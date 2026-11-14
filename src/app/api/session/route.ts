import { NextResponse } from "next/server";
import {
  encodeSession,
  getSessionWithData,
  inactivityLimitMs,
  sessionCookie,
  sessionMaxAge,
} from "@/lib/session";

export const dynamic = "force-dynamic";

/** Returns the current session status and, if active, slides the inactivity
    window by reissuing the cookie with a fresh last-activity timestamp. */
export async function GET() {
  const data = await getSessionWithData();
  if (!data) {
    const res = NextResponse.json({ ok: false, error: "Signed out" }, { status: 401 });
    const cookie = sessionCookie("", 0);
    res.cookies.set(cookie.name, cookie.value, cookie.options);
    return res;
  }

  const { user, session } = data;
  const inactivityMs = inactivityLimitMs(user.role, session.remember);
  const res = NextResponse.json({
    ok: true,
    data: {
      userId: user.id,
      role: user.role,
      remember: session.remember,
      inactivityMs,
    },
  });
  const cookie = sessionCookie(
    encodeSession(user.id, user.sessionVersion, session.remember, Date.now()),
    sessionMaxAge(user.role, session.remember)
  );
  res.cookies.set(cookie.name, cookie.value, cookie.options);
  return res;
}
