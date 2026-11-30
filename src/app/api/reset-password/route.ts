import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { authEvents, users } from "@/db/schema";
import { isPasswordStrong } from "@/lib/auth";
import { normaliseEmail } from "@/lib/identity";
import { rejectCrossSite } from "@/lib/csrf";
import { clientIp } from "@/lib/clientIp";
import { sessionCookie } from "@/lib/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const noStore = { "Cache-Control": "no-store, max-age=0" };

const bad = (error: string, status = 400) =>
  NextResponse.json({ ok: false, error }, { status, headers: noStore });

async function recordReset(ip: string | null, userId: number) {
  try {
    await db.insert(authEvents).values({
      identifier: `reset:complete:${userId}`,
      ip,
      success: true,
      userId,
    });
  } catch {
    /* best effort */
  }
}

interface Body {
  newPassword?: string;
}

export async function POST(req: Request) {
  const csrf = rejectCrossSite(req);
  if (csrf) return csrf;

  const ip = clientIp(req);

  let body: Body;
  try {
    body = await req.json();
  } catch {
    return bad("Bad request");
  }

  const newPassword = body.newPassword ?? "";
  if (!isPasswordStrong(newPassword)) {
    return bad("New password needs at least 8 characters.");
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user: authUser },
  } = await supabase.auth.getUser();
  if (!authUser?.email) {
    return bad("That reset link has expired. Request a new one.", 401);
  }

  const email = normaliseEmail(authUser.email);

  /* Prefer the identity link. Fall back to the verified email so a legacy
     account can be linked at the moment the reset completes. */
  let rows = await db
    .select()
    .from(users)
    .where(eq(users.authUserId, authUser.id))
    .limit(1);
  let user = rows[0];
  if (!user) {
    rows = await db.select().from(users).where(eq(users.email, email)).limit(1);
    user = rows[0];
  }
  if (!user) return bad("No account matches this reset link.", 400);

  if (user.authUserId && user.authUserId !== authUser.id) {
    return bad("This reset link doesn't match this account.", 403);
  }

  if (!user.authUserId) {
    const [conflict] = await db
      .select()
      .from(users)
      .where(eq(users.authUserId, authUser.id))
      .limit(1);
    if (conflict && conflict.id !== user.id) {
      return bad("This reset link doesn't match this account.", 403);
    }
  }

  const { error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) return bad(error.message, 400);

  const nextVersion = (user.sessionVersion ?? 0) + 1;
  await db
    .update(users)
    .set({
      authUserId: authUser.id,
      /* The Supabase password is now the only password for this account. */
      passwordHash: null,
      sessionVersion: nextVersion,
      mustChangePassword: false,
      failedLoginCount: 0,
    })
    .where(eq(users.id, user.id));

  /* The recovery link is single use: clear every session it could have
     created, then send the person to a normal password sign-in. */
  try {
    await supabase.auth.signOut({ scope: "global" });
  } catch {
    /* The cookie is cleared below even if the server call fails. */
  }

  await recordReset(ip, user.id);

  const res = NextResponse.json({ ok: true }, { headers: noStore });
  const cookie = sessionCookie("", 0);
  res.cookies.set(cookie.name, cookie.value, cookie.options);
  return res;
}
