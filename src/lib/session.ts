import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";

export type SessionUser = typeof users.$inferSelect;

/* ==========================================================================
   Signed session cookie.

   The cookie used to be the bare user id ("km_user=3"), which meant anyone
   could become anyone — including the admin — by editing a cookie. It is now
   "km_user=<id>.<hmac>", signed with a server-only secret. A forged or
   tampered id fails the signature check and is treated as signed out.
   ========================================================================== */

export const SESSION_COOKIE = "km_user";

const SESSION_MAX_AGE = 60 * 60 * 24 * 7;

function sessionSecret(): string {
  const explicit = process.env.SESSION_SECRET?.trim();
  if (explicit) return explicit;
  /* Fall back to the DB password so production (where SESSION_SECRET is not
     set yet) still signs with a secret that never lives in the repo. */
  const fromDb = process.env.DATABASE_PASSWORD?.trim();
  if (fromDb) return fromDb;
  /* Local dev only. Never reached in production because DATABASE_PASSWORD is set. */
  return "kijijimall-local-dev-secret";
}

function sign(payload: string): string {
  return createHmac("sha256", sessionSecret()).update(payload).digest("base64url");
}

/** Value to store in the km_user cookie for a freshly signed-in user.
    The session version is part of the signed payload, so bumping it on the
    account signs that person out of every device they are signed in on. */
export function encodeSession(userId: number, sessionVersion = 0): string {
  const payload = `${userId}.${sessionVersion}`;
  return `${payload}.${sign(payload)}`;
}

/** Verify a cookie value and return the user id + session version, or null if
    it was tampered with. */
function decodeSession(raw: string): { id: number; version: number } | null {
  const parts = raw.split(".");
  if (parts.length !== 3) return null;
  const id = Number(parts[0]);
  const version = Number(parts[1]);
  if (!Number.isInteger(id) || id <= 0) return null;
  if (!Number.isInteger(version) || version < 0) return null;

  const expected = Buffer.from(sign(`${id}.${version}`), "utf8");
  const actual = Buffer.from(parts[2], "utf8");
  if (expected.length !== actual.length) return null;
  if (!timingSafeEqual(expected, actual)) return null;
  return { id, version };
}

/** Cookie options shared by login, signup and logout. */
export function sessionCookie(value: string, maxAge = SESSION_MAX_AGE) {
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
 * moment it expires — and the row is corrected on the way past, so the admin
 * list tells the truth instead of showing a suspension that ended weeks ago.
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
    await db
      .update(users)
      .set({ status: "active", suspendedUntil: null, statusChangedAt: new Date() })
      .where(eq(users.id, user.id));
    return false;
  }
  return true;
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const store = await cookies();
  const raw = store.get(SESSION_COOKIE)?.value;
  if (!raw) return null;
  const session = decodeSession(raw);
  if (!session) return null;
  const rows = await db.select().from(users).where(eq(users.id, session.id));
  const user = rows[0];
  if (!user) return null;

  /* The cookie was signed for an older session version — the password was
     reset or the account was locked out, so this device is signed out. */
  if (user.sessionVersion !== session.version) return null;

  /* Disabled accounts lose access on the very next request: the row is read
     fresh every time, so a ban does not wait for the cookie to expire. */
  if (await isAccountBlocked(user)) return null;

  return user;
}
