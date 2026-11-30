import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { and, count, eq, gte } from "drizzle-orm";
import { db } from "@/db";
import { authEvents, users } from "@/db/schema";
import { rejectCrossSite } from "@/lib/csrf";
import { clientIp } from "@/lib/clientIp";
import { isValidEmail, normaliseEmail } from "@/lib/identity";
import { appOrigin } from "@/lib/auth-core/origin";
import { recordEmailSent, tooManyEmails } from "@/lib/auth-core/email-throttle";
import {
  createSupabaseAdminClient,
  createSupabaseAnonClient,
} from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const WINDOW_MS = 60 * 60 * 1000;
const MAX_PER_EMAIL = 3;
const MAX_PER_IP = 5;

const noStore = { "Cache-Control": "no-store, max-age=0" };

/** The answer never changes, so an attacker cannot learn which emails exist. */
const ok = () => NextResponse.json({ ok: true }, { headers: noStore });
const limited = () =>
  NextResponse.json(
    { ok: false, error: "Too many reset requests. Try again in an hour." },
    { status: 429, headers: { ...noStore, "Retry-After": "3600" } }
  );

async function countEvents(identifier: string, since: Date): Promise<number> {
  const [row] = await db
    .select({ n: count() })
    .from(authEvents)
    .where(
      and(eq(authEvents.identifier, identifier), gte(authEvents.createdAt, since))
    );
  return Number(row?.n ?? 0);
}

async function tooManyRequests(email: string, ip: string | null): Promise<boolean> {
  const since = new Date(Date.now() - WINDOW_MS);
  const [byEmail, byIp, shared] = await Promise.all([
    countEvents(`reset:${email}`, since),
    ip ? countEvents(`reset:ip:${ip}`, since) : Promise.resolve(0),
    tooManyEmails(),
  ]);
  return byEmail >= MAX_PER_EMAIL || byIp >= MAX_PER_IP || shared;
}

async function recordEvent(identifier: string, ip: string | null, userId: number | null) {
  try {
    await db.insert(authEvents).values({ identifier, ip, success: true, userId });
  } catch {
    /* A logging failure must not break the response. */
  }
}

interface Body {
  email?: string;
}

export async function POST(req: Request) {
  const csrf = rejectCrossSite(req);
  if (csrf) return csrf;

  let body: Body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Bad request" },
      { status: 400, headers: noStore }
    );
  }

  const email = normaliseEmail(body.email ?? "");
  if (!isValidEmail(email)) return ok();

  const ip = clientIp(req);
  if (await tooManyRequests(email, ip)) return limited();

  const rows = await db.select().from(users).where(eq(users.email, email)).limit(1);
  const user = rows[0];

  let sent = false;
  if (user) {
    const redirectTo = `${appOrigin(req)}/auth/callback?next=${encodeURIComponent(
      "/reset-password"
    )}`;
    try {
      const supabase = createSupabaseAnonClient();

      /* Legacy accounts have no Supabase identity yet. Create an unlinked one
         so the recovery email has somewhere to land. The local account is
         linked only after the emailed link is completed. */
      if (!user.authUserId) {
        try {
          const admin = createSupabaseAdminClient();
          await admin.auth.admin.createUser({
            email,
            password: randomBytes(32).toString("base64url"),
            email_confirm: true,
            user_metadata: { patakaribu_user_id: user.id },
          });
        } catch {
          /* "already registered" is fine: the address already has an identity. */
        }
      }

      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });
      sent = !error;
    } catch {
      /* Keep the same answer whether or not the address has an account. */
    }
  }

  if (ip) await recordEvent(`reset:ip:${ip}`, ip, user?.id ?? null);
  if (sent) {
    await recordEvent(`reset:${email}`, ip, user?.id ?? null);
    await recordEmailSent();
  }

  return ok();
}
