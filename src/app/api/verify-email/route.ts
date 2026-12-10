import { NextResponse } from "next/server";
import { and, count, eq, gte } from "drizzle-orm";
import { db } from "@/db";
import { authEvents } from "@/db/schema";
import { rejectCrossSite } from "@/lib/csrf";
import { clientIp } from "@/lib/clientIp";
import { isValidEmail, normaliseEmail } from "@/lib/identity";
import { safeNextPath } from "@/lib/auth-core/redirect";
import { appOrigin } from "@/lib/auth-core/origin";
import { createServerClient } from "@supabase/ssr";
import { hardenedSupabaseCookieFlags } from "@/lib/supabase/cookieFlags";

export const dynamic = "force-dynamic";

const WINDOW_MS = 15 * 60 * 1000;
const MAX_PER_IP = 30;
const MAX_PER_EMAIL = 10;
const noStore = { "Cache-Control": "no-store, max-age=0" };
const bad = (error: string, status = 400) =>
  NextResponse.json({ ok: false, error }, { status, headers: noStore });

function env(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} is not set`);
  return value;
}

async function countEvents(identifier: string, since: Date) {
  const [row] = await db
    .select({ n: count() })
    .from(authEvents)
    .where(and(eq(authEvents.identifier, identifier), gte(authEvents.createdAt, since)));
  return Number(row?.n ?? 0);
}

export async function POST(req: Request) {
  const csrf = rejectCrossSite(req);
  if (csrf) return csrf;

  let body: { email?: string; token?: string; next?: string };
  try {
    body = await req.json();
  } catch {
    return bad("Bad request");
  }

  const email = normaliseEmail(body.email ?? "");
  const token = String(body.token ?? "").replace(/\s+/g, "").trim();
  const next = safeNextPath(body.next, "/account");
  if (!isValidEmail(email)) return bad("Enter your email address.");
  if (!/^\d{6,8}$/.test(token)) return bad("Enter the 6-digit code from your email.");

  const ip = clientIp(req);
  const since = new Date(Date.now() - WINDOW_MS);
  const [byIp, byEmail] = await Promise.all([
    ip ? countEvents(`verify:otp:ip:${ip}`, since) : Promise.resolve(0),
    countEvents(`verify:otp:${email}`, since),
  ]);
  if (byIp >= MAX_PER_IP || byEmail >= MAX_PER_EMAIL) {
    return NextResponse.json(
      { ok: false, error: "Too many attempts. Try again in a few minutes." },
      { status: 429, headers: { ...noStore, "Retry-After": "900" } }
    );
  }

  try {
    if (ip) await db.insert(authEvents).values({ identifier: `verify:otp:ip:${ip}`, ip, success: false, userId: null });
  } catch {}
  try {
    await db.insert(authEvents).values({ identifier: `verify:otp:${email}`, ip, success: false, userId: null });
  } catch {}

  const response = NextResponse.json({ ok: true, data: { redirect: next } }, { headers: noStore });
  try {
    const supabase = createServerClient(
      env("NEXT_PUBLIC_SUPABASE_URL"),
      env("NEXT_PUBLIC_SUPABASE_ANON_KEY"),
      {
        cookies: {
          getAll() {
            // No request cookie adapter needed for verifyOtp; but keep shape.
            return [] as { name: string; value: string }[];
          },
          setAll(cookiesToSet) {
            for (const { name, value, options } of cookiesToSet) {
              response.cookies.set({ name, value, ...options, ...hardenedSupabaseCookieFlags() });
            }
          },
        },
      }
    );
    const { data, error } = await supabase.auth.verifyOtp({ email, token, type: "signup" });
    if (error || !data.session) {
      return bad("That code is invalid or has expired. Check the code or request a new one.", 401);
    }
    return response;
  } catch (e) {
    const msg = (e as { message?: string })?.message?.toLowerCase() ?? "";
    if (msg.includes("expired") || msg.includes("invalid")) {
      return bad("That code is invalid or has expired. Check the code or request a new one.", 401);
    }
    return bad("Verification is temporarily unavailable. Try again shortly.", 503);
  }
}
