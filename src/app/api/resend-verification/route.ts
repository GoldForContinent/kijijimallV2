import { NextResponse } from "next/server";
import { and, count, eq, gte } from "drizzle-orm";
import { db } from "@/db";
import { authEvents } from "@/db/schema";
import { rejectCrossSite } from "@/lib/csrf";
import { clientIp } from "@/lib/clientIp";
import { isValidEmail, normaliseEmail } from "@/lib/identity";
import { safeNextPath } from "@/lib/auth-core/redirect";
import { appOrigin } from "@/lib/auth-core/origin";
import {
  MAX_RESENDS_PER_IP,
  recordEmailSent,
  tooManyEmails,
} from "@/lib/auth-core/email-throttle";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const RESEND_WINDOW_MS = 60 * 60 * 1000;
const MAX_RESENDS_PER_EMAIL = 3;

const noStore = { "Cache-Control": "no-store, max-age=0" };

const ok = () => NextResponse.json({ ok: true }, { headers: noStore });
const limited = () =>
  NextResponse.json(
    { ok: false, error: "Too many requests. Try again in an hour." },
    { status: 429, headers: { ...noStore, "Retry-After": "3600" } }
  );

async function countEvents(identifier: string, since: Date): Promise<number> {
  const [row] = await db
    .select({ n: count() })
    .from(authEvents)
    .where(
      and(
        eq(authEvents.identifier, identifier),
        gte(authEvents.createdAt, since)
      )
    );
  return Number(row?.n ?? 0);
}

async function tooManyResends(email: string, ip: string | null): Promise<boolean> {
  const since = new Date(Date.now() - RESEND_WINDOW_MS);
  const [byEmail, byIp, shared] = await Promise.all([
    countEvents(`verify:resend:${email}`, since),
    ip ? countEvents(`verify:resend:ip:${ip}`, since) : Promise.resolve(0),
    tooManyEmails(),
  ]);
  return (
    byEmail >= MAX_RESENDS_PER_EMAIL ||
    byIp >= MAX_RESENDS_PER_IP ||
    shared
  );
}

async function recordEvent(identifier: string, ip: string | null): Promise<void> {
  try {
    await db.insert(authEvents).values({ identifier, ip, success: true, userId: null });
  } catch {
    /* A logging failure must not break the response. */
  }
}

export async function POST(req: Request) {
  const csrf = rejectCrossSite(req);
  if (csrf) return csrf;

  let body: { email?: string; next?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Bad request" },
      { status: 400, headers: noStore }
    );
  }

  const email = normaliseEmail(body.email ?? "");
  if (!email || !isValidEmail(email)) return ok();

  const ip = clientIp(req);
  if (await tooManyResends(email, ip)) return limited();

  let sent = false;
  try {
    const origin = appOrigin(req);
    const next = safeNextPath(body.next);
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.resend({
      type: "signup",
      email,
      options: {
        emailRedirectTo: `${origin}/auth/callback?next=${encodeURIComponent(next)}`,
      },
    });
    sent = !error;
  } catch {
    /* Keep the same answer whether or not the address has an account. */
  }

  /* Count every attempt from an IP so repeated probing cannot hammer Auth,
     even when the address has no account and no email is actually sent. */
  if (ip) await recordEvent(`verify:resend:ip:${ip}`, ip);

  if (sent) {
    await recordEvent(`verify:resend:${email}`, ip);
    await recordEmailSent();
  }

  return ok();
}
