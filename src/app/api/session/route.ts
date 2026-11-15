import { NextResponse } from "next/server";
import { and, count, gte } from "drizzle-orm";
import { db } from "@/db";
import { authEvents } from "@/db/schema";
import { eq } from "drizzle-orm";
import {
  encodeSession,
  getSessionWithData,
  inactivityLimitMs,
  sessionCookie,
  sessionMaxAge,
} from "@/lib/session";
import type { ApiErrorResponse, SessionStatusSuccess } from "@/lib/apiContracts";

export const dynamic = "force-dynamic";

const SESSION_TOUCH_WINDOW_MS = 15 * 60 * 1000;
const MAX_SESSION_TOUCHES_PER_IP = 180;

function clientIp(req: Request): string | null {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim() || null;
  return req.headers.get("x-real-ip") ?? null;
}

async function tooManySessionTouches(ip: string | null): Promise<boolean> {
  if (!ip) return false;
  const since = new Date(Date.now() - SESSION_TOUCH_WINDOW_MS);
  try {
    const [byIp] = await db
      .select({ n: count() })
      .from(authEvents)
      .where(and(eq(authEvents.identifier, `session:ip:${ip}`), gte(authEvents.createdAt, since)));
    return Number(byIp?.n ?? 0) >= MAX_SESSION_TOUCHES_PER_IP;
  } catch {
    return false;
  }
}

async function recordSessionTouch(ip: string | null, userId: number | null) {
  if (!ip) return;
  try {
    await db.insert(authEvents).values({ identifier: `session:ip:${ip}`, ip, success: true, userId });
  } catch {
    /* best effort */
  }
}

/** Returns the current session status and, if active, slides the inactivity
    window by reissuing the cookie with a fresh last-activity timestamp. */
export async function GET(req: Request) {
  const ip = clientIp(req);
  if (await tooManySessionTouches(ip)) {
    return NextResponse.json({ ok: false, error: "Too many requests" } satisfies ApiErrorResponse, { status: 429 });
  }
  const data = await getSessionWithData();
  if (!data) {
    const res = NextResponse.json({ ok: false, error: "Signed out" } satisfies ApiErrorResponse, { status: 401 });
    const cookie = sessionCookie("", 0);
    res.cookies.set(cookie.name, cookie.value, cookie.options);
    return res;
  }

  const { user, session } = data;
  const inactivityMs = inactivityLimitMs(user.role, session.remember);
  const payload: SessionStatusSuccess = {
    ok: true,
    data: {
      userId: user.id,
      role: user.role,
      remember: session.remember,
      inactivityMs,
    },
  };
  const res = NextResponse.json(payload, { status: 200 });
  const cookie = sessionCookie(
    encodeSession(user.id, user.sessionVersion, session.remember, Date.now()),
    sessionMaxAge(user.role, session.remember)
  );
  res.cookies.set(cookie.name, cookie.value, cookie.options);
  await recordSessionTouch(ip, user.id);
  return res;
}
