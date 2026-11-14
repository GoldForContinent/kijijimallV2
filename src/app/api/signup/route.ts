import { NextResponse } from "next/server";
import { db } from "@/db";
import { businessTypes, storeCategories, stores, users, zones } from "@/db/schema";
import { and, asc, eq, sql } from "drizzle-orm";
import { hashPassword, isPasswordStrong, normalisePhone } from "@/lib/auth";
import { ageFromDob, isSex, isValidEmail, MIN_AGE, normaliseEmail } from "@/lib/identity";
import { CATALOGUE_BY_SLUG } from "@/lib/catalogue";
import { slugify } from "@/lib/utils";
import { encodeSession, sessionCookie, sessionMaxAge } from "@/lib/session";
import { rejectCrossSite } from "@/lib/csrf";

export const dynamic = "force-dynamic";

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
}

const bad = (error: string, status = 400) =>
  NextResponse.json({ ok: false, error }, { status });

export async function POST(req: Request) {
  const csrf = rejectCrossSite(req);
  if (csrf) return csrf;
  let body: Body;
  try {
    body = await req.json();
  } catch {
    return bad("Bad request");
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
  if (!email) return bad("Enter your email address — you'll use it to sign in.");
  if (!isValidEmail(email)) return bad("That email doesn't look right.");
  if (!isSex(sex)) return bad("Select your sex so we can complete your profile.");
  const age = ageFromDob(dateOfBirth);
  if (age === null) return bad("Enter a valid date of birth.");
  if (age < MIN_AGE)
    return bad(`You must be ${MIN_AGE} or older to create a KijijiMall account.`, 403);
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
  if (phoneTaken[0]) return bad("That phone number already has an account. Try signing in.", 409);
  if (userTaken[0]) return bad("That username is taken. Pick another.", 409);
  if (emailTaken[0]) return bad("That email already has an account. Try signing in.", 409);

  /* ---------- business branch ---------- */
  let businessType: typeof businessTypes.$inferSelect | undefined;
  let zone: typeof zones.$inferSelect | undefined;
  const storeName = (body.storeName ?? "").trim();

  if (accountType === "business") {
    const entry = body.businessTypeSlug ? CATALOGUE_BY_SLUG[body.businessTypeSlug] : undefined;
    if (!entry) return bad("Pick what kind of business you run.");
    if (storeName.length < 2) return bad("Give your business a name.");

    const [bt] = await db.select().from(businessTypes).where(eq(businessTypes.slug, entry.slug));
    if (!bt) return bad("That business type isn't available right now.", 409);
    businessType = bt;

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
    if (!zone) return bad("No active zones yet — ask an admin to open one.", 409);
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
        role: accountType === "business" ? "vendor" : "customer",
      })
      .returning();
  } catch (e) {
    /* Lost a race against a signup with the same phone/email/username. */
    if ((e as { code?: string }).code === "23505") {
      return bad("Those details already have an account. Try signing in.", 409);
    }
    throw e;
  }

  let createdStore: typeof stores.$inferSelect | undefined;

  if (accountType === "business" && businessType && zone) {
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

    /* seed the store with the trade's starter categories so the dashboard
       is never an empty shell on first login */
    const entry = CATALOGUE_BY_SLUG[businessType.slug];
    if (entry && entry.starterCategories.length > 0) {
      await db.insert(storeCategories).values(
        entry.starterCategories.map((cat, i) => ({
          storeId: createdStore!.id,
          name: cat,
          sortOrder: i + 1,
        }))
      );
    }

    await db.update(users).set({ storeId: createdStore.id }).where(eq(users.id, user.id));
    user.storeId = createdStore.id;
  }

  const res = NextResponse.json({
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
      /** where the client should land after signup */
      redirect: accountType === "business" ? "/vendor" : "/account",
    },
  });

  const remember = true;
  const cookie = sessionCookie(
    encodeSession(user.id, user.sessionVersion, remember),
    sessionMaxAge(user.role, remember)
  );
  res.cookies.set(cookie.name, cookie.value, cookie.options);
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
