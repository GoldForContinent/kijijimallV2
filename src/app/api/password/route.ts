import { NextResponse } from "next/server";
import { db } from "@/db";
import { consultations, housing, listings, riders, stores, users, wishlists } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getSessionUser, sessionCookie, encodeSession } from "@/lib/session";
import { hashPassword, isPasswordStrong, verifyPassword } from "@/lib/auth";
import { rejectCrossSite } from "@/lib/csrf";

export const dynamic = "force-dynamic";

const bad = (error: string, status = 400) =>
  NextResponse.json({ ok: false, error }, { status });

interface ChangeBody {
  currentPassword?: string;
  newPassword?: string;
}

/** Change the signed-in user's password (reuse of the current one is rejected). */
export async function POST(req: Request) {
  const csrf = rejectCrossSite(req);
  if (csrf) return csrf;
  const me = await getSessionUser();
  if (!me) return bad("Sign in to change your password.", 401);

  let body: ChangeBody;
  try {
    body = await req.json();
  } catch {
    return bad("Bad request");
  }

  const currentPassword = body.currentPassword ?? "";
  const newPassword = body.newPassword ?? "";

  if (!me.passwordHash) {
    return bad(
      "This is a demo account with no password. Create your own account to set one.",
      403
    );
  }
  if (!verifyPassword(currentPassword, me.passwordHash)) {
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

  const res = NextResponse.json({ ok: true });
  const cookie = sessionCookie(encodeSession(me.id, nextVersion));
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

  let body: DeleteBody;
  try {
    body = await req.json();
  } catch {
    return bad("Bad request");
  }

  if ((body.confirmation ?? "").trim() !== me.name && (body.confirmation ?? "").trim() !== "DELETE") {
    return bad("Type your name or DELETE to confirm.");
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
