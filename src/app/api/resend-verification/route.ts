import { NextResponse } from "next/server";
import { and, count, eq, gte } from "drizzle-orm";
import { db } from "@/db";
import { authEvents } from "@/db/schema";
import { rejectCrossSite } from "@/lib/csrf";
import { clientIp } from "@/lib/clientIp";
import { isValidEmail, normaliseEmail } from "@/lib/identity";
import { safeNextPath } from "@/lib/auth-core/redirect";
import { appOrigin } from "@/lib/auth-core/origin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const RESEND_WINDOW_MS = 60 * 60 * 1000;
const MAX_RESENDS_PER_EMAIL = 3;

const ok = () => NextResponse.json({ ok: true });

async function tooManyResends(email: string): Promise<boolean> {
  const [row] = await db
    .select({ n: count() })
    .from(authEvents)
    .where(
      and(
        eq(authEvents.identifier, `verify:resend:${email}`),
        gte(authEvents.createdAt, new Date(Date.now() - RESEND_WINDOW_MS))
      )
    );
  return Number(row?.n ?? 0) >= MAX_RESENDS_PER_EMAIL;
}

export async function POST(req: Request) {
  const csrf = rejectCrossSite(req);
  if (csrf) return csrf;

  let body: { email?: string; next?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Bad request" }, { status: 400 });
  }

  const email = normaliseEmail(body.email ?? "");
  if (!email || !isValidEmail(email)) return ok();
  if (await tooManyResends(email)) {
    return NextResponse.json(
      { ok: false, error: "Too many requests. Try again in an hour." },
      { status: 429 }
    );
  }

  try {
    const origin = appOrigin(req);
    const next = safeNextPath(body.next);
    const supabase = await createSupabaseServerClient();
    await supabase.auth.resend({
      type: "signup",
      email,
      options: {
        emailRedirectTo: `${origin}/auth/callback?next=${encodeURIComponent(next)}`,
      },
    });
  } catch {
    /* Keep the same answer whether or not the address has an account. */
  }

  try {
    await db.insert(authEvents).values({
      identifier: `verify:resend:${email}`,
      ip: clientIp(req),
      success: true,
      userId: null,
    });
  } catch {
    /* A logging failure must not break the response. */
  }

  return ok();
}
