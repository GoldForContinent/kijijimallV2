import { NextResponse } from "next/server";
import { db } from "@/db";
import { authEvents, businessTypes, storeCategories, stores, users, zones } from "@/db/schema";
import { and, asc, count, eq, gte, lt, sql } from "drizzle-orm";
import { hashPassword, isPasswordStrong, normalisePhone } from "@/lib/auth";
import { ageFromDob, isSex, isValidEmail, MIN_AGE, normaliseEmail } from "@/lib/identity";
import { slugify } from "@/lib/utils";
import { rejectCrossSite } from "@/lib/csrf";
import { clientIp } from "@/lib/clientIp";
import { createSupabaseAdminClient, createSupabaseServerClient } from "@/lib/supabase/server";
import { recordEmailSent, tooManyEmails } from "@/lib/auth-core/email-throttle";
import { safeNextPath } from "@/lib/auth-core/redirect";
import { appOrigin } from "@/lib/auth-core/origin";
import { expandStarterCategories } from "@/lib/store-categories";

export const dynamic = "force-dynamic";

const SIGNUP_WINDOW_MS = 60 * 60 * 1000;
const MAX_SIGNUPS_PER_IP = 10;
const MAX_SIGNUPS_PER_IDENTIFIER = 5;
const EVENT_RETENTION_MS = 7 * 24 * 60 * 60 * 1000;

interface Body {
  accountType?: "customer" | "business";
  name?: string;
  username?: string;
  phone?: string;
  email?: string;
  password?: string;
  /** profile / legal gate */
  sex?: string;
  dateOfBirth?: string;
  /** business only */
  businessTypeSlug?: string;
  storeName?: string;
  zoneSlug?: string;
  next?: string;
}

const noStore = { "Cache-Control": "no-store, max-age=0" };

const bad = (error: string, status = 400) =>
  NextResponse.json({ ok: false, error }, { status, headers: noStore });



function signupIdentifier(body: Body): string {
  const email = normaliseEmail(body.email ?? "");
  if (email) return `signup:email:${email}`;
  const phone = normalisePhone(body.phone ?? "");
  if (phone) return `signup:phone:${phone}`;
  const username = (body.username ?? "").trim().toLowerCase();
  return username ? `signup:user:${username}` : "signup:unknown";
}

async function tooManySignupAttempts(identifier: string, ip: string | null): Promise<boolean> {
  const since = new Date(Date.now() - SIGNUP_WINDOW_MS);

  const [byIdentifier] = await db
    .select({ n: count() })
    .from(authEvents)
    .where(
      and(
        eq(authEvents.identifier, identifier),
        eq(authEvents.success, true),
        gte(authEvents.createdAt, since)
      )
    );
  if (Number(byIdentifier?.n ?? 0) >= MAX_SIGNUPS_PER_IDENTIFIER) return true;

  if (ip) {
    const [byIp] = await db
      .select({ n: count() })
      .from(authEvents)
      .where(
        and(
          eq(authEvents.identifier, `signup:ip:${ip}`),
          gte(authEvents.createdAt, since)
        )
      );
    if (Number(byIp?.n ?? 0) >= MAX_SIGNUPS_PER_IP) return true;
  }
  return false;
}

async function recordSignupEvent(identifier: string, ip: string | null, success: boolean, userId: number | null) {
  try {
    await db.insert(authEvents).values({ identifier, ip, success, userId });
    if (ip) {
      await db.insert(authEvents).values({ identifier: `signup:ip:${ip}`, ip, success, userId });
    }
    if (Math.random() < 0.05) {
      await db.delete(authEvents).where(lt(authEvents.createdAt, new Date(Date.now() - EVENT_RETENTION_MS)));
    }
  } catch (e) {
    console.warn("[signup] event log failed:", (e as Error).message);
  }
}

/** Undo local rows when Supabase Auth cannot complete the signup. */
async function rollbackSignup(
  userId: number,
  storeId?: number,
  authUserId?: string
): Promise<void> {
  try {
    if (storeId) {
      await db.delete(storeCategories).where(eq(storeCategories.storeId, storeId));
      await db.delete(stores).where(eq(stores.id, storeId));
    }
    await db.delete(users).where(eq(users.id, userId));
  } catch (e) {
    console.warn("[signup] rollback failed:", (e as Error).message);
  }

  /* If we created the Auth identity but could not link it, remove the orphan
     so the same email can be used again after the fault is fixed. */
  if (authUserId) {
    try {
      const admin = createSupabaseAdminClient();
      await admin.auth.admin.deleteUser(authUserId);
    } catch (e) {
      console.warn("[signup] auth rollback failed:", (e as Error).message);
    }
  }
}

export async function POST(req: Request) {
  const csrf = rejectCrossSite(req);
  if (csrf) return csrf;
  let body: Body;
  try {
    body = await req.json();
  } catch {
    return bad("Bad request");
  }

  const ip = clientIp(req);
  const identifier = signupIdentifier(body);
  if (await tooManySignupAttempts(identifier, ip)) {
    return bad("Too many signup attempts. Please try again later.", 429);
  }
  if (await tooManyEmails()) {
    return bad("Too many signups right now. Try again in an hour.", 429);
  }

  const accountType = body.accountType === "business" ? "business" : "customer";
  const name = (body.name ?? "").trim();
  const username = (body.username ?? "").trim().toLowerCase();
  const phone = normalisePhone(body.phone ?? "");
  const email = normaliseEmail(body.email ?? "");
  const password = body.password ?? "";
  const sex = body.sex;
  const dateOfBirth = (body.dateOfBirth ?? "").trim();

  /* ---------- validation ---------- */
  if (name.length < 2) return bad("Tell us your name.");
  if (username.length < 3) return bad("Username needs at least 3 characters.");
  if (!/^[a-z0-9_]+$/.test(username))
    return bad("Username can use letters, numbers and underscore only.");
  if (phone.length < 10) return bad("Enter a valid phone number, e.g. 0722 123 456.");
  if (!email) return bad("Enter your email address. You'll use it to sign in.");
  if (!isValidEmail(email)) return bad("That email doesn't look right.");
  if (!isSex(sex)) return bad("Select your sex so we can complete your profile.");
  const age = ageFromDob(dateOfBirth);
  if (age === null) return bad("Enter a valid date of birth.");
  if (age < MIN_AGE)
    return bad(`You must be ${MIN_AGE} or older to create a PataKaribu account.`, 403);
  if (age > 120) return bad("That date of birth doesn't look right.");
  if (!isPasswordStrong(password)) return bad("Password needs at least 8 characters.");

  const [phoneTaken, userTaken, emailTaken] = await Promise.all([
    /* Compare the subscriber part of the number so 0722…, +254722… and
       254722… are all recognised as the same person (the database enforces
       this with a unique index too). */
    db
      .select({ id: users.id })
      .from(users)
      .where(
        sql`right(regexp_replace(${users.phone}, '\\D', '', 'g'), 9) = right(regexp_replace(${phone}, '\\D', '', 'g'), 9)`
      ),
    db.select({ id: users.id }).from(users).where(eq(users.username, username)),
    db.select({ id: users.id }).from(users).where(eq(users.email, email)),
  ]);
  if (phoneTaken[0] || userTaken[0] || emailTaken[0]) {
    return bad("We couldn't create an account with those details. Try signing in or use different details.", 409);
  }

  /* ---------- business branch ---------- */
  let businessType: typeof businessTypes.$inferSelect | undefined;
  let zone: typeof zones.$inferSelect | undefined;
  const storeName = (body.storeName ?? "").trim();

  if (accountType === "business") {
    const slug = (body.businessTypeSlug ?? "").trim().toLowerCase();
    if (!slug) return bad("Pick what kind of business you run.");

    const [bt] = await db
      .select()
      .from(businessTypes)
      .where(and(eq(businessTypes.slug, slug), eq(businessTypes.isActive, true)));
    if (!bt) return bad("That business type isn't available right now.", 409);
    businessType = bt;

    /* A landlord/host has no shop counter, so a store name is optional there. */
    if (bt.flowType !== "housing" && storeName.length < 2)
      return bad("Give your business a name.");

    if (body.zoneSlug) {
      [zone] = await db.select().from(zones).where(eq(zones.slug, body.zoneSlug));
    }
    if (!zone) {
      [zone] = await db
        .select()
        .from(zones)
        .where(eq(zones.isActive, true))
        .orderBy(asc(zones.id))
        .limit(1);
    }
    if (!zone) return bad("No active zones yet. Ask an admin to open one.", 409);
  }

  /* ---------- create the account ---------- */
  let user: typeof users.$inferSelect | undefined;
  try {
    [user] = await db
      .insert(users)
      .values({
        name,
        username,
        phone,
        email,
        sex,
        dateOfBirth,
        passwordHash: hashPassword(password),
        /* Picking the landlord/host trade opens the property console, not a
           shop counter. Everyone else who runs a business gets a vendor store. */
        role:
          accountType === "business"
            ? businessType?.flowType === "housing"
              ? "landlord"
              : "vendor"
            : "customer",
      })
      .returning();
  } catch (e) {
    /* Lost a race against a signup with the same phone/email/username. */
    if ((e as { code?: string }).code === "23505") {
      return bad("We couldn't create an account with those details. Try signing in or use different details.", 409);
    }
    throw e;
  }

  let createdStore: typeof stores.$inferSelect | undefined;

  if (accountType === "business" && businessType && zone && businessType.flowType !== "housing") {
    /* unique slug: base, then base-2, base-3 … */
    const base = slugify(storeName) || "store";
    const clash = await db
      .select({ slug: stores.slug })
      .from(stores)
      .where(sql`${stores.slug} = ${base} or ${stores.slug} like ${base + "-%"}`);
    const taken = new Set(clash.map((c) => c.slug));
    let slug = base;
    for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`;

    [createdStore] = await db
      .insert(stores)
      .values({
        zoneId: zone.id,
        businessTypeId: businessType.id,
        ownerId: user.id,
        name: storeName,
        slug,
        phone,
        status: "pending",
        isOpen: true,
      })
      .returning();

    /* Seed the store with the admin-configured starter categories so the
       dashboard is never an empty shell on first login. A starter written as
       "Drinks > Wines" becomes a shelf inside the Drinks aisle. */
    const starterRows = expandStarterCategories(businessType.starterCategories);
    if (starterRows.length > 0) {
      const roots = starterRows.filter((r) => !r.parentName);
      const insertedRoots = await db
        .insert(storeCategories)
        .values(
          roots.map((r) => ({
            storeId: createdStore!.id,
            name: r.name,
            sortOrder: r.sortOrder,
          }))
        )
        .returning();
      const rootIdByName = new Map(insertedRoots.map((r) => [r.name, r.id]));

      const children = starterRows.filter((r) => r.parentName);
      if (children.length > 0) {
        await db.insert(storeCategories).values(
          children.map((r) => ({
            storeId: createdStore!.id,
            parentId: rootIdByName.get(r.parentName!) ?? null,
            name: r.name,
            sortOrder: r.sortOrder,
          }))
        );
      }
    }

    await db.update(users).set({ storeId: createdStore.id }).where(eq(users.id, user.id));
    user.storeId = createdStore.id;
  }

  /* Every new account goes through Supabase Auth email confirmation. The link
     opens /auth/callback, which creates the signed-in session and returns the
     shopper to checkout when they came from there. There is no silent legacy
     bypass: if Auth cannot send the confirmation, no usable account is left
     behind. Existing legacy accounts keep their password path at login. */
  const nextPath = safeNextPath(
    body.next,
    businessType?.flowType === "housing"
      ? "/landlord"
      : accountType === "business"
        ? "/vendor"
        : "/account"
  );
  const origin = appOrigin(req);
  let authUserId: string;

  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: `${origin}/auth/callback?next=${encodeURIComponent(nextPath)}`,
        data: { name, patakaribu_user_id: user.id },
      },
    });
    if (error) throw error;
    if (!data.user) throw new Error("Supabase Auth did not return a user");
    /* Supabase returns an obfuscated user with no identities when the email is
       already registered. Never link a new local account to that identity. */
    if (Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      await rollbackSignup(user.id, createdStore?.id);
      return bad(
        "We couldn't create an account with those details. Try signing in or use different details.",
        409
      );
    }
    authUserId = data.user.id;
  } catch (e) {
    console.warn("[signup] Supabase Auth signup failed:", (e as Error).message);
    await rollbackSignup(user.id, createdStore?.id);
    return bad("Signup is temporarily unavailable. Try again shortly.", 503);
  }

  try {
    await db
      .update(users)
      .set({ authUserId, passwordHash: null })
      .where(eq(users.id, user.id));
  } catch (e) {
    console.warn("[signup] could not link Auth user:", (e as Error).message);
    await rollbackSignup(user.id, createdStore?.id, authUserId);
    return bad("Signup is temporarily unavailable. Try again shortly.", 503);
  }
  user.authUserId = authUserId;
  await recordEmailSent();

  const res = NextResponse.json(
    {
      ok: true,
      data: {
        user: { id: user.id, name: user.name, role: user.role },
        store: createdStore
          ? {
              id: createdStore.id,
              slug: createdStore.slug,
              name: createdStore.name,
              status: createdStore.status,
              flowType: businessType!.flowType,
            }
          : null,
        /** the client waits for the confirmation link before signing in */
        redirect: null,
        requiresVerification: true,
        email,
        next: nextPath,
      },
    },
    { headers: noStore }
  );

  await recordSignupEvent(identifier, ip, true, user.id);
  return res;
}

/** Used by the signup wizard to render the business-type picker straight
    from the DB, so an admin disabling a type removes it from the form. */
export async function GET() {
  const rows = await db
    .select()
    .from(businessTypes)
    .where(and(eq(businessTypes.isActive, true)))
    .orderBy(asc(businessTypes.sortOrder));

  return NextResponse.json({
    ok: true,
    data: rows,
  });
}
