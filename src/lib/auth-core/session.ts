import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { users } from "@/db/schema";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { accessTokenAal, hasVerifiedMfaFactor } from "./mfa";

/* Importing @/db validates DATABASE_URL at module load. Keep it lazy so the
   pure session helpers in this module can be unit-tested without a DB. */
async function getDb() {
  return (await import("@/db")).db;
}

export type SessionUser = typeof users.$inferSelect;

/* ==========================================================================
   Signed session cookie.

   The cookie is "<payload>.<hmac>" with a server-only secret, so a forged or
   tampered value is rejected. It carries a "remember" flag and the last
   activity time so we can enforce inactivity timeouts:
     - admin: 10 minutes of inactivity (short, privileged session)
     - non-admin, not remembered: 30 minutes of inactivity
     - non-admin, remembered: up to 7 days (sliding on activity)

   Legacy cookies ("id.version.sig", 3 parts) are accepted for backward
   compatibility and treated as remembered with no idle timeout until the next
   refresh/login.
   ========================================================================== */

export const SESSION_COOKIE = "km_user";

export const REMEMBER_MAX_AGE = 60 * 60 * 24 * 7; // 7 days
export const DEFAULT_INACTIVITY_MS = 30 * 60 * 1000; // 30 minutes
export const ADMIN_INACTIVITY_MS = 10 * 60 * 1000; // 10 minutes

export interface SessionData {
  id: number;
  version: number;
  remember: boolean;
  lastActivity: number; // epoch ms
  legacy: boolean;
}

function databaseUrlPassword(): string | null {
  const raw = process.env.DATABASE_URL?.trim();
  if (!raw) return null;
  try {
    const url = new URL(raw);
    return url.password || null;
  } catch {
    return null;
  }
}

function sessionSecret(): string {
  const explicit = process.env.SESSION_SECRET?.trim();
  if (explicit) return explicit;
  /* Fall back to the DB password so production still signs with a secret that
     never lives in the repo. */
  const fromDb = process.env.DATABASE_PASSWORD?.trim() || databaseUrlPassword();
  if (fromDb) return fromDb;
  /* Never let a production deployment silently use the public dev secret. */
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "SESSION_SECRET is not set. Refusing to sign sessions with the development secret."
    );
  }
  /* Local dev only. */
  return "patakaribu-local-dev-secret";
}

function sign(payload: string): string {
  return createHmac("sha256", sessionSecret()).update(payload).digest("base64url");
}

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a, "utf8");
  const bb = Buffer.from(b, "utf8");
  if (ab.length !== bb.length) return false;
  return timingSafeEqual(ab, bb);
}

/** Inactivity limit for this session, given the account role. */
export function inactivityLimitMs(role: string, remember: boolean): number {
  if (role === "admin") return ADMIN_INACTIVITY_MS;
  return remember ? REMEMBER_MAX_AGE * 1000 : DEFAULT_INACTIVITY_MS;
}

/** How long the browser should keep the cookie. The server-side inactivity
    check is the real authority. */
export function sessionMaxAge(role: string, remember: boolean): number {
  if (remember && role !== "admin") return REMEMBER_MAX_AGE;
  // short sessions: keep the cookie long enough for the server to enforce
  // inactivity, but don't persist for a week
  return 60 * 60 * 24;
}

/** Value to store in the km_user cookie for a freshly signed-in user. */
export function encodeSession(
  userId: number,
  sessionVersion = 0,
  remember = true,
  lastActivity = Date.now()
): string {
  const payload = `${userId}.${sessionVersion}.${remember ? 1 : 0}.${Math.floor(lastActivity / 1000)}`;
  return `${payload}.${sign(payload)}`;
}

/** Verify a cookie value and return its data, or null if tampered with. */
export function decodeSession(raw: string): SessionData | null {
  const parts = raw.split(".");

  // Legacy: id.version.sig
  if (parts.length === 3) {
    const id = Number(parts[0]);
    const version = Number(parts[1]);
    if (!Number.isInteger(id) || id <= 0) return null;
    if (!Number.isInteger(version) || version < 0) return null;
    if (!safeEqual(sign(`${id}.${version}`), parts[2])) return null;
    return { id, version, remember: true, lastActivity: Date.now(), legacy: true };
  }

  // Current: id.version.remember.lastActivity.sig
  if (parts.length !== 5) return null;
  const id = Number(parts[0]);
  const version = Number(parts[1]);
  const remember = parts[2] === "1" ? true : parts[2] === "0" ? false : null;
  const lastSec = Number(parts[3]);
  if (!Number.isInteger(id) || id <= 0) return null;
  if (!Number.isInteger(version) || version < 0) return null;
  if (remember === null) return null;
  if (!Number.isInteger(lastSec) || lastSec <= 0) return null;

  const payload = `${id}.${version}.${parts[2]}.${parts[3]}`;
  if (!safeEqual(sign(payload), parts[4])) return null;
  return { id, version, remember, lastActivity: lastSec * 1000, legacy: false };
}

/** Cookie options shared by login, signup, refresh and logout. */
export function sessionCookie(value: string, maxAge = REMEMBER_MAX_AGE) {
  return {
    name: SESSION_COOKIE,
    value,
    options: {
      path: "/",
      maxAge,
      httpOnly: true,
      sameSite: "lax" as const,
      secure: process.env.NODE_ENV === "production",
    },
  };
}

/**
 * True when the account must not be used.
 *
 * A ban or a deletion blocks for good. A timed suspension lifts itself the
 * moment it expires — and the row is corrected on the way past.
 */
export async function isAccountBlocked(user: {
  id: number;
  status: string;
  suspendedUntil: Date | null;
}): Promise<boolean> {
  if (user.status === "active") return false;
  if (
    user.status === "suspended" &&
    user.suspendedUntil &&
    user.suspendedUntil.getTime() <= Date.now()
  ) {
    await (await getDb())
      .update(users)
      .set({ status: "active", suspendedUntil: null, statusChangedAt: new Date() })
      .where(eq(users.id, user.id));
    return false;
  }
  return true;
}

function isInactive(session: SessionData, user: { role: string }): boolean {
  if (session.legacy) return false;
  return Date.now() - session.lastActivity > inactivityLimitMs(user.role, session.remember);
}

type SupabaseServerClient = Awaited<ReturnType<typeof createSupabaseServerClient>>;

/** Assurance level of the current Supabase session, read from its access token. */
async function currentAal(supabase: SupabaseServerClient): Promise<string | null> {
  try {
    const { data } = await supabase.auth.getSession();
    return accessTokenAal(data.session?.access_token);
  } catch {
    return null;
  }
}

/**
 * An admin with a verified factor must present it before the session counts.
 * An AAL1 session is a password-only sign-in, so it never reaches admin data.
 */
async function adminMfaBlocks(
  authUser: { factors?: { status?: string | null }[] | null },
  supabase: SupabaseServerClient
): Promise<boolean> {
  if (!hasVerifiedMfaFactor(authUser)) return false;
  return (await currentAal(supabase)) !== "aal2";
}

/** A Supabase SSR session cookie exists only for linked (migrated) accounts. */
async function hasSupabaseSessionCookie(): Promise<boolean> {
  const store = await cookies();
  /* @supabase/ssr splits large session values into `...-auth-token.0`, `.1`,
     etc. Match the chunked names too, or a confirmed session looks signed out. */
  return store.getAll().some((c) => /^sb-.+-auth-token(?:\.\d+)?$/.test(c.name));
}

/**
 * Resolve the signed-in user. Supabase Auth wins for linked accounts; the
 * legacy signed cookie remains valid for accounts that have not been migrated
 * yet, so the cutover can happen account-by-account with no lockout.
 */
export async function getSessionUser(): Promise<SessionUser | null> {
  if (await hasSupabaseSessionCookie()) {
    try {
      const supabase = await createSupabaseServerClient();
      const {
        data: { user: authUser },
      } = await supabase.auth.getUser();
      if (authUser) {
        const rows = await (await getDb())
          .select()
          .from(users)
          .where(eq(users.authUserId, authUser.id))
          .limit(1);
        const user = rows[0];
        if (!user || (await isAccountBlocked(user))) return null;
        if (user.role === "admin" && (await adminMfaBlocks(authUser, supabase))) return null;
        return user;
      }
    } catch {
      /* Supabase unavailable — fall back to the signed legacy cookie. */
    }
  }

  const store = await cookies();
  const raw = store.get(SESSION_COOKIE)?.value;
  if (!raw) return null;
  const session = decodeSession(raw);
  if (!session) return null;
  const rows = await (await getDb()).select().from(users).where(eq(users.id, session.id));
  const user = rows[0];
  if (!user) return null;

  /* Once an account is linked, its old scrypt cookie must not be accepted. */
  if (user.authUserId) return null;
  if (user.sessionVersion !== session.version) return null;
  if (await isAccountBlocked(user)) return null;
  if (isInactive(session, user)) return null;

  return user;
}

/** Like getSessionUser but also returns the decoded session (for refresh). */
export async function getSessionWithData(): Promise<{ user: SessionUser; session: SessionData } | null> {
  if (await hasSupabaseSessionCookie()) {
    try {
      const supabase = await createSupabaseServerClient();
      const {
        data: { user: authUser },
      } = await supabase.auth.getUser();
      if (authUser) {
        const rows = await (await getDb())
          .select()
          .from(users)
          .where(eq(users.authUserId, authUser.id))
          .limit(1);
        const user = rows[0];
        if (!user || (await isAccountBlocked(user))) return null;
        if (user.role === "admin" && (await adminMfaBlocks(authUser, supabase))) return null;
        /* Supabase owns the inactivity policy for linked accounts. */
        return {
          user,
          session: {
            id: user.id,
            version: user.sessionVersion,
            remember: true,
            lastActivity: Date.now(),
            legacy: true,
          },
        };
      }
    } catch {
      /* fall through to legacy cookie */
    }
  }

  const store = await cookies();
  const raw = store.get(SESSION_COOKIE)?.value;
  if (!raw) return null;
  const session = decodeSession(raw);
  if (!session) return null;
  const rows = await (await getDb()).select().from(users).where(eq(users.id, session.id));
  const user = rows[0];
  if (!user) return null;
  if (user.authUserId) return null;
  if (user.sessionVersion !== session.version) return null;
  if (await isAccountBlocked(user)) return null;
  if (isInactive(session, user)) return null;
  return { user, session };
}

/**
 * A linked admin who proved their password but has not yet passed MFA.
 * The login screen uses this to show the code step instead of asking for the
 * password again. It deliberately does not grant a session.
 */
export async function getPendingMfaUser(): Promise<{ name: string; email: string } | null> {
  if (!(await hasSupabaseSessionCookie())) return null;
  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user: authUser },
    } = await supabase.auth.getUser();
    if (!authUser || !hasVerifiedMfaFactor(authUser)) return null;
    if ((await currentAal(supabase)) === "aal2") return null;

    const rows = await (await getDb())
      .select()
      .from(users)
      .where(eq(users.authUserId, authUser.id))
      .limit(1);
    const user = rows[0];
    if (!user || user.role !== "admin") return null;
    return { name: user.name, email: user.email ?? authUser.email ?? "" };
  } catch {
    return null;
  }
}
