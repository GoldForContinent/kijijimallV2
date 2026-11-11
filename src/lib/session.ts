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

function sign(id: number): string {
  return createHmac("sha256", sessionSecret()).update(String(id)).digest("base64url");
}

/** Value to store in the km_user cookie for a freshly signed-in user. */
export function encodeSession(userId: number): string {
  return `${userId}.${sign(userId)}`;
}

/** Verify a cookie value and return the user id, or null if it was tampered with. */
function decodeSession(raw: string): number | null {
  const dot = raw.lastIndexOf(".");
  if (dot <= 0) return null;
  const id = Number(raw.slice(0, dot));
  if (!Number.isInteger(id) || id <= 0) return null;

  const expected = Buffer.from(sign(id), "utf8");
  const actual = Buffer.from(raw.slice(dot + 1), "utf8");
  if (expected.length !== actual.length) return null;
  if (!timingSafeEqual(expected, actual)) return null;
  return id;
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

export async function getSessionUser(): Promise<SessionUser | null> {
  const store = await cookies();
  const raw = store.get(SESSION_COOKIE)?.value;
  if (!raw) return null;
  const id = decodeSession(raw);
  if (!id) return null;
  const rows = await db.select().from(users).where(eq(users.id, id));
  const user = rows[0];
  if (!user) return null;

  /* Disabled accounts lose access on the very next request: the row is read
     fresh every time, so a ban does not wait for the cookie to expire. */
  if (user.status !== "active") return null;

  return user;
}
