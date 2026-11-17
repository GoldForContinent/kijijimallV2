import { NextResponse } from "next/server";
import { db } from "@/db";
import { authEvents, consultations, housing, listings, riders, stores, users, wishlists } from "@/db/schema";
import { and, count, eq, gte, lt } from "drizzle-orm";
import { getSessionUser, getSessionWithData, sessionCookie, sessionMaxAge, encodeSession } from "@/lib/session";
import { hashPassword, isPasswordStrong, verifyPassword } from "@/lib/auth";
import { rejectCrossSite } from "@/lib/csrf";
import { clientIp } from "@/lib/clientIp";
import { createSupabaseAdminClient, createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const PWD_WINDOW_MS = 15 * 60 * 1000;
const MAX_PWD_FAILURES_PER_USER = 10;
const MAX_PWD_FAILURES_PER_IP = 30;
const MAX_DELETE_PER_USER = 5;
const EVENT_RETENTION_MS = 7 * 24 * 60 * 60 * 1000;

const bad = (error: string, status = 400) =>
  NextResponse.json({ ok: false, error }, { status });



async function tooManyPasswordAttempts(userId: number, ip: string | null): Promise<boolean> {
  const since = new Date(Date.now() - PWD_WINDOW_MS);
  const identifier = `password:${userId}`;
  const [byUser] = await db
    .select({ n: count() })
    .from(authEvents)
    .where(and(eq(authEvents.identifier, identifier), eq(authEvents.success, false), gte(authEvents.createdAt, since)));
  if (Number(byUser?.n ?? 0) >= MAX_PWD_FAILURES_PER_USER) return true;
  if (ip) {
    const [byIp] = await db
      .select({ n: count() })
      .from(authEvents)
      .where(and(eq(authEvents.identifier, `password:ip:${ip}`), eq(authEvents.success, false), gte(authEvents.createdAt, since)));
    if (Number(byIp?.n ?? 0) >= MAX_PWD_FAILURES_PER_IP) return true;
  }
  return false;
}

async function tooManyDeleteAttempts(userId: number, ip: string | null): Promise<boolean> {
  const since = new Date(Date.now() - PWD_WINDOW_MS);
  const [byUser] = await db
    .select({ n: count() })
    .from(authEvents)
    .where(and(eq(authEvents.identifier, `account-delete:${userId}`), gte(authEvents.createdAt, since)));
  if (Number(byUser?.n ?? 0) >= MAX_DELETE_PER_USER) return true;
  if (ip) {
    const [byIp] = await db
      .select({ n: count() })
      .from(authEvents)
      .where(and(eq(authEvents.identifier, `account-delete:ip:${ip}`), gte(authEvents.createdAt, since)));
    if (Number(byIp?.n ?? 0) >= MAX_DELETE_PER_USER) return true;
  }
  return false;
}

async function recordPasswordEvent(identifier: string, ip: string | null, success: boolean, userId: number | null) {
  try {
    await db.insert(authEvents).values({ identifier, ip, success, userId });
    if (Math.random() < 0.05) {
      await db.delete(authEvents).where(lt(authEvents.createdAt, new Date(Date.now() - EVENT_RETENTION_MS)));
    }
  } catch (e) {
    console.warn("[password] event log failed:", (e as Error).message);
  }
}

interface ChangeBody {
  currentPassword?: string;
  newPassword?: string;
}

/** Change the signed-in user's password (reuse of the current one is rejected). */
export async function POST(req: Request) {
  const csrf = rejectCrossSite(req);
  if (csrf) return csrf;
  const sessionData = await getSessionWithData();
  if (!sessionData) return bad("Sign in to change your password.", 401);
  const { user: me, session } = sessionData;
  const ip = clientIp(req);

  if (await tooManyPasswordAttempts(me.id, ip)) {
    return bad("Too many attempts. Please try again later.", 429);
  }

  let body: ChangeBody;
  try {
    body = await req.json();
  } catch {
    return bad("Bad request");
  }

  const currentPassword = body.currentPassword ?? "";
  const newPassword = body.newPassword ?? "";

  /* Linked accounts change their password in Supabase Auth. Reauthenticate
     with the current password first so a stolen session alone is not enough. */
  if (me.authUserId) {
    if (!me.email) return bad("This account has no email on file.", 400);
    if (!isPasswordStrong(newPassword)) return bad("New password needs at least 8 characters.");
    try {
      const supabase = await createSupabaseServerClient();
      const { error: reauthError } = await supabase.auth.signInWithPassword({
        email: me.email,
        password: currentPassword,
      });
      if (reauthError) {
        await recordPasswordEvent(`password:${me.id}`, ip, false, me.id);
        return bad("Your current password doesn't match.", 401);
      }
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) return bad(error.message, 400);
      await db
        .update(users)
        .set({ mustChangePassword: false, failedLoginCount: 0 })
        .where(eq(users.id, me.id));
      await recordPasswordEvent(`password:${me.id}`, ip, true, me.id);
      return NextResponse.json({ ok: true });
    } catch {
      return bad("Password service is temporarily unavailable.", 503);
    }
  }

  if (!me.passwordHash) {
    return bad(
      "This is a demo account with no password. Create your own account to set one.",
      403
    );
  }
  if (!verifyPassword(currentPassword, me.passwordHash)) {
    await recordPasswordEvent(`password:${me.id}`, ip, false, me.id);
    if (ip) await recordPasswordEvent(`password:ip:${ip}`, ip, false, me.id);
    return bad("Your current password doesn't match.", 401);
  }
  if (!isPasswordStrong(newPassword)) return bad("New password needs at least 8 characters.");
  if (verifyPassword(newPassword, me.passwordHash)) {
    return bad("Your new password is the same as your current one — pick a different one.");
  }

  /* Bump the session version so any other device signed in with the old
     password is signed out, then hand this device a fresh cookie. */
  const nextVersion = (me.sessionVersion ?? 0) + 1;
  await db
    .update(users)
    .set({
      passwordHash: hashPassword(newPassword),
      sessionVersion: nextVersion,
      mustChangePassword: false,
      failedLoginCount: 0,
    })
    .where(eq(users.id, me.id));

  await recordPasswordEvent(`password:${me.id}`, ip, true, me.id);

  const res = NextResponse.json({ ok: true });
  const cookie = sessionCookie(
    encodeSession(me.id, nextVersion, session.remember, Date.now()),
    sessionMaxAge(me.role, session.remember)
  );
  res.cookies.set(cookie.name, cookie.value, cookie.options);
  return res;
}

interface DeleteBody {
  confirmation?: string;
}

/** Permanently delete the signed-in account and everything it owns. */
export async function DELETE(req: Request) {
  const csrf = rejectCrossSite(req);
  if (csrf) return csrf;
  const me = await getSessionUser();
  if (!me) return bad("Sign in to delete your account.", 401);
  const ip = clientIp(req);

  if (await tooManyDeleteAttempts(me.id, ip)) {
    return bad("Too many attempts. Please try again later.", 429);
  }

  await recordPasswordEvent(`account-delete:${me.id}`, ip, true, me.id);
  if (ip) await recordPasswordEvent(`account-delete:ip:${ip}`, ip, true, me.id);

  let body: DeleteBody;
  try {
    body = await req.json();
  } catch {
    return bad("Bad request");
  }

  if ((body.confirmation ?? "").trim() !== me.name && (body.confirmation ?? "").trim() !== "DELETE") {
    return bad("Type your name or DELETE to confirm.");
  }

  /* Remove the Supabase identity first so a deleted profile cannot leave a
     reusable Auth login behind. If Auth is down, keep the local account too. */
  if (me.authUserId) {
    try {
      const admin = createSupabaseAdminClient();
      const { error } = await admin.auth.admin.deleteUser(me.authUserId);
      if (error) throw error;
    } catch (e) {
      console.error("[account-delete] Supabase Auth deletion failed:", (e as Error).message);
      return bad("Account deletion is temporarily unavailable. Try again shortly.", 503);
    }
  }

  /* hard-remove what the account owns; history that belongs to orders stays */
  const myStoreIds = (
    await db.select({ id: stores.id }).from(stores).where(eq(stores.ownerId, me.id))
  ).map((s) => s.id);

  await db.delete(consultations).where(eq(consultations.userId, me.id));
  await db.delete(listings).where(eq(listings.sellerUserId, me.id));
  await db.delete(housing).where(eq(housing.landlordUserId, me.id));
  await db.delete(wishlists).where(eq(wishlists.userId, me.id));
  await db.update(riders).set({ userId: null }).where(eq(riders.userId, me.id));
  for (const storeId of myStoreIds) {
    await db.delete(stores).where(eq(stores.id, storeId));
  }
  await db.delete(users).where(eq(users.id, me.id));

  const res = NextResponse.json({ ok: true });
  const cookie = sessionCookie("", 0);
  res.cookies.set(cookie.name, cookie.value, cookie.options);
  return res;
}
