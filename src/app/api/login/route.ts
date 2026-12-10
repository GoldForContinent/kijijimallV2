import { NextResponse } from "next/server";
import { db } from "@/db";
import { authEvents, mfaRecoveryCodes, users } from "@/db/schema";
import { and, count, eq, gte, isNull, lt, or } from "drizzle-orm";
import { normalisePhone, verifyPassword } from "@/lib/auth";
import { normaliseEmail } from "@/lib/identity";
import { encodeSession, isAccountBlocked, sessionCookie, sessionMaxAge } from "@/lib/session";
import { hashRecoveryCode, hasVerifiedMfaFactor } from "@/lib/auth-core/mfa";
import { rejectCrossSite } from "@/lib/csrf";
import { clientIp } from "@/lib/clientIp";
import { createSupabaseAdminClient, createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/* One-tap demo sign-in is OFF unless DEMO_LOGIN=true, and it can never hand
   out an admin session even when enabled. */
const demoLoginEnabled = () => process.env.DEMO_LOGIN === "true";

/* Brute-force protection. Counted in Postgres so the limit holds across
   serverless instances instead of resetting with every cold start. */
const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES_PER_IDENTIFIER = 10;
const MAX_FAILURES_PER_IP = 40;
const EVENT_RETENTION_MS = 7 * 24 * 60 * 60 * 1000;

interface Body {
  action?: string;
  /** demo one-tap path */
  userId?: number;
  /** real credential path — email, phone number or username */
  identifier?: string;
  password?: string;
  /** keep the session across browser restarts (still subject to inactivity rules) */
  remember?: boolean;
  /** second factor: 6-digit TOTP code or a one-time recovery code */
  code?: string;
  recoveryCode?: boolean;
}

/* A fixed scrypt hash so an unknown account costs the same password check as
   a real one. Without it, response timing can reveal which accounts exist. */
const DUMMY_PASSWORD_HASH =
  "d2a02401285ad3930488e60670ce363e:711d0badd68c7d82974ee9e02143dcd5f4d3a1e12804ff72fdf1deddf6032e9aa8279d826ba8476213be1d5ab54666dd39ab3008b3c22f509154dfd786601b22";

const noStore = { "Cache-Control": "no-store, max-age=0" };

const bad = (error: string, status = 400) =>
  NextResponse.json({ ok: false, error }, { status, headers: noStore });



/** Canonical form used for the throttle key, so 0722…, +254722… and 254722…
    all count against the same bucket. */
function canonicalIdentifier(raw: string): string {
  const value = raw.trim();
  if (value.includes("@")) return normaliseEmail(value);
  if (value.replace(/\D/g, "").length >= 9) return normalisePhone(value);
  return value.toLowerCase();
}

async function tooManyAttempts(identifier: string, ip: string | null): Promise<boolean> {
  const since = new Date(Date.now() - WINDOW_MS);

  const [byIdentifier] = await db
    .select({ n: count() })
    .from(authEvents)
    .where(
      and(
        eq(authEvents.identifier, identifier),
        eq(authEvents.success, false),
        gte(authEvents.createdAt, since)
      )
    );
  if (Number(byIdentifier?.n ?? 0) >= MAX_FAILURES_PER_IDENTIFIER) return true;

  if (ip) {
    const [byIp] = await db
      .select({ n: count() })
      .from(authEvents)
      .where(
        and(eq(authEvents.ip, ip), eq(authEvents.success, false), gte(authEvents.createdAt, since))
      );
    if (Number(byIp?.n ?? 0) >= MAX_FAILURES_PER_IP) return true;
  }

  return false;
}

/** Best-effort: a logging failure must never block a login attempt. */
async function recordAuthEvent(
  identifier: string,
  ip: string | null,
  success: boolean,
  userId: number | null
) {
  try {
    await db.insert(authEvents).values({ identifier, ip, success, userId });
    if (Math.random() < 0.05) {
      await db.delete(authEvents).where(lt(authEvents.createdAt, new Date(Date.now() - EVENT_RETENTION_MS)));
    }
  } catch (e) {
    console.warn("[auth] event log failed:", (e as Error).message);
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

  if (body.action === "logout") {
    try {
      const supabase = await createSupabaseServerClient();
      await supabase.auth.signOut();
    } catch {
      /* no Supabase session — the legacy cookie is cleared below */
    }
    const res = NextResponse.json({ ok: true }, { headers: noStore });
    const cookie = sessionCookie("", 0);
    res.cookies.set(cookie.name, cookie.value, cookie.options);
    return res;
  }

  const ip = clientIp(req);

  /* ---------- second factor for a linked admin ----------
     The password step already created a Supabase AAL1 session. AAL1 never
     counts as signed in for an admin with a verified factor, so this branch
     must pass the TOTP challenge (or a recovery code) before the app cookie
     is issued. */
  if (body.action === "mfa") {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user: authUser },
    } = await supabase.auth.getUser();
    if (!authUser) {
      return bad("Your sign-in expired. Enter your password again.", 401);
    }

    const rows = await db
      .select()
      .from(users)
      .where(eq(users.authUserId, authUser.id))
      .limit(1);
    const user = rows[0];
    if (!user) return bad("Those details don't match an account.", 401);
    if (await isAccountBlocked(user)) {
      return bad("This account is disabled. Contact support.", 403);
    }

    const throttleKey = `mfa:${user.id}`;
    if (await tooManyAttempts(throttleKey, ip)) {
      return NextResponse.json(
        { ok: false, error: "Too many attempts. Please try again in 15 minutes." },
        {
          status: 429,
          headers: { ...noStore, "Retry-After": String(WINDOW_MS / 1000) },
        }
      );
    }

    const code = (body.code ?? "").trim();
    if (!code) return bad("Enter the 6-digit code from your authenticator app.");
    const remember = body.remember === true;

    if (body.recoveryCode === true) {
      const [recovery] = await db
        .select()
        .from(mfaRecoveryCodes)
        .where(
          and(
            eq(mfaRecoveryCodes.userId, user.id),
            eq(mfaRecoveryCodes.codeHash, hashRecoveryCode(code)),
            isNull(mfaRecoveryCodes.usedAt)
          )
        )
        .limit(1);

      if (!recovery) {
        await recordAuthEvent(throttleKey, ip, false, user.id);
        return bad("That recovery code didn't work.", 401);
      }

      /* A recovery code is a break-glass path: remove the factors so the
         AAL1 session is usable again, then make the admin enrol afresh. */
      try {
        const factors = await supabase.auth.mfa.listFactors();
        const admin = createSupabaseAdminClient();
        for (const factor of factors.data?.all ?? []) {
          if (factor.status !== "verified") continue;
          const { error } = await admin.auth.admin.mfa.deleteFactor({
            id: factor.id,
            userId: authUser.id,
          });
          if (error) throw error;
        }
      } catch (e) {
        console.error("[auth] recovery factor removal failed:", (e as Error).message);
        return bad("Recovery is temporarily unavailable. Try again shortly.", 503);
      }

      /* Burn the code only after the factor is gone, so a failed attempt
         leaves the same code usable for a retry. */
      await db
        .update(mfaRecoveryCodes)
        .set({ usedAt: new Date() })
        .where(eq(mfaRecoveryCodes.id, recovery.id));

      await db.delete(mfaRecoveryCodes).where(eq(mfaRecoveryCodes.userId, user.id));
      const nextVersion = (user.sessionVersion ?? 0) + 1;
      await db
        .update(users)
        .set({ sessionVersion: nextVersion, lastLoginAt: new Date(), failedLoginCount: 0 })
        .where(eq(users.id, user.id));
      await recordAuthEvent(throttleKey, ip, true, user.id);
      return withSession({ ...user, sessionVersion: nextVersion }, remember, {
        mfaReset: true,
      });
    }

    const factors = await supabase.auth.mfa.listFactors();
    const verified =
      factors.data?.all?.find(
        (factor) => factor.status === "verified" && factor.factor_type === "totp"
      ) ?? factors.data?.totp?.[0];

    /* The factor disappeared (for example after recovery in another tab), so
       the password-only session is safe to finish. */
    if (!verified) {
      await recordAuthEvent(throttleKey, ip, true, user.id);
      await db
        .update(users)
        .set({ lastLoginAt: new Date(), failedLoginCount: 0 })
        .where(eq(users.id, user.id));
      return withSession(user, remember);
    }

    const { error } = await supabase.auth.mfa.challengeAndVerify({
      factorId: verified.id,
      code,
    });
    if (error) {
      await recordAuthEvent(throttleKey, ip, false, user.id);
      return bad("That code didn't work. Use the newest code from your app.", 401);
    }

    await recordAuthEvent(throttleKey, ip, true, user.id);
    await db
      .update(users)
      .set({ lastLoginAt: new Date(), failedLoginCount: 0 })
      .where(eq(users.id, user.id));
    return withSession(user, remember);
  }

  /* ---------- demo one-tap (seeded accounts, no password) ----------
     Opt-in only, and admins are explicitly excluded: demo mode must never be
     a route to the admin console. */
  if (body.userId !== undefined) {
    if (!demoLoginEnabled()) return bad("Quick sign in is unavailable.", 403);
    const id = Number(body.userId);
    if (!Number.isInteger(id) || id <= 0) return bad("Unknown account");
    const rows = await db.select().from(users).where(eq(users.id, id));
    const demoUser = rows[0];
    if (!demoUser || demoUser.role === "admin") return bad("Unknown account");
    if (await isAccountBlocked(demoUser)) return bad("This account is disabled. Contact support.", 403);
    await db.update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, demoUser.id));
    return withSession(demoUser, true);
  }

  /* ---------- email / phone / username + password ---------- */
  if (body.action === "login" || body.identifier) {
    const raw = (body.identifier ?? "").trim();
    if (!raw) return bad("Enter your email, phone number or username.");

    const throttleKey = canonicalIdentifier(raw);
    if (await tooManyAttempts(throttleKey, ip)) {
      return NextResponse.json(
        { ok: false, error: "Too many attempts. Please try again in 15 minutes." },
        {
          status: 429,
          headers: { ...noStore, "Retry-After": String(WINDOW_MS / 1000) },
        }
      );
    }

    const rows = raw.includes("@")
      ? await db.select().from(users).where(eq(users.email, normaliseEmail(raw))).limit(1)
      : await db
          .select()
          .from(users)
          .where(or(eq(users.phone, normalisePhone(raw)), eq(users.username, raw.toLowerCase())))
          .limit(1);

    const user = rows[0];
    /* Same message and the same scrypt work whether the account exists or not
       — stops both message-based and timing-based account enumeration. */
    if (!user) {
      verifyPassword(body.password ?? "", DUMMY_PASSWORD_HASH);
      await recordAuthEvent(throttleKey, ip, false, null);
      return bad("Those details don't match an account.", 401);
    }

    if (await isAccountBlocked(user)) {
      await recordAuthEvent(throttleKey, ip, false, user.id);
      return bad("This account is disabled. Contact support.", 403);
    }

    /* Linked accounts authenticate against Supabase Auth. Their legacy scrypt
       hash is intentionally ignored so an old password cannot bypass Auth. */
    if (user.authUserId) {
      if (!user.email) {
        await recordAuthEvent(throttleKey, ip, false, user.id);
        return bad("Those details don't match an account.", 401);
      }
      let authUser: { factors?: { status?: string | null }[] | null } | null = null;
      try {
        const supabase = await createSupabaseServerClient();
        const { data: signIn, error } = await supabase.auth.signInWithPassword({
          email: user.email,
          password: body.password ?? "",
        });
        if (error) {
          const msg = (error.message || "").toLowerCase();
          if (msg.includes("email not confirmed")) {
            await recordAuthEvent(throttleKey, ip, false, user.id);
            return NextResponse.json(
              {
                ok: false,
                code: "email_not_confirmed",
                error: "Confirm your email first. Enter the 6-digit code we sent you, or request a new one.",
              },
              { status: 403, headers: noStore }
            );
          }
          await recordAuthEvent(throttleKey, ip, false, user.id);
          await db
            .update(users)
            .set({
              failedLoginCount: (user.failedLoginCount ?? 0) + 1,
              lastFailedLoginAt: new Date(),
            })
            .where(eq(users.id, user.id));
          return bad("Those details don't match an account.", 401);
        }
        authUser = signIn.user;
        if (user.role === "admin" && !authUser?.factors) {
          const { data } = await supabase.auth.getUser();
          authUser = data.user ?? authUser;
        }
      } catch (e) {
        const msg = (e as { message?: string })?.message?.toLowerCase() ?? "";
        if (msg.includes("email not confirmed")) {
          return NextResponse.json(
            { ok: false, code: "email_not_confirmed", error: "Confirm your email first. Enter the code we sent you, or request a new one." },
            { status: 403, headers: noStore }
          );
        }
        return bad("Login is temporarily unavailable. Try again shortly.", 503);
      }

      /* An admin with a verified factor stops here at AAL1. The Supabase
         session exists, but getSessionUser refuses it until AAL2. */
      if (user.role === "admin" && hasVerifiedMfaFactor(authUser)) {
        await recordAuthEvent(throttleKey, ip, true, user.id);
        return NextResponse.json(
          { ok: true, data: { mfaRequired: true, name: user.name } },
          { headers: noStore }
        );
      }

      await recordAuthEvent(throttleKey, ip, true, user.id);
      await db
        .update(users)
        .set({ lastLoginAt: new Date(), failedLoginCount: 0 })
        .where(eq(users.id, user.id));
      return withSession(user, body.remember === true);
    }

    /* Demo accounts have no hash. If demo mode is on, point at the buttons;
       otherwise answer exactly like "no such account" so the response can't
       be used to enumerate users. */
    if (!user.passwordHash) {
      verifyPassword(body.password ?? "", DUMMY_PASSWORD_HASH);
      await recordAuthEvent(throttleKey, ip, false, user.id);
      if (demoLoginEnabled()) {
        return bad("This account uses quick sign in. Select it from the list below.", 403);
      }
      return bad("Those details don't match an account.", 401);
    }

    if (!verifyPassword(body.password ?? "", user.passwordHash)) {
      await recordAuthEvent(throttleKey, ip, false, user.id);
      await db
        .update(users)
        .set({
          failedLoginCount: (user.failedLoginCount ?? 0) + 1,
          lastFailedLoginAt: new Date(),
        })
        .where(eq(users.id, user.id));
      return bad("Those details don't match an account.", 401);
    }

    await recordAuthEvent(throttleKey, ip, true, user.id);
    await db
      .update(users)
      .set({ lastLoginAt: new Date(), failedLoginCount: 0 })
      .where(eq(users.id, user.id));

    return withSession(user, body.remember === true);
  }

  return bad("Unknown action");
}

function withSession(
  user: typeof users.$inferSelect,
  remember: boolean,
  extra?: Record<string, unknown>
) {
  const res = NextResponse.json(
    {
      ok: true,
      data: {
        user: {
          id: user.id,
          name: user.name,
          role: user.role,
          mustChangePassword: user.mustChangePassword,
        },
        ...extra,
      },
    },
    { headers: noStore }
  );
  const cookie = sessionCookie(
    encodeSession(user.id, user.sessionVersion, remember),
    sessionMaxAge(user.role, remember)
  );
  res.cookies.set(cookie.name, cookie.value, cookie.options);
  return res;
}
