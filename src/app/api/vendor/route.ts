import { NextResponse } from "next/server";
import { db } from "@/db";
import { authEvents } from "@/db/schema";
import { and, count, eq, gte } from "drizzle-orm";
import { getSessionUser } from "@/lib/session";
import { rejectCrossSite } from "@/lib/csrf";
import { getMyVendorStore } from "@/lib/vendorAuth";
import { getVendorDashboard } from "@/lib/vendor/dashboard";
import { dispatchVendorMutation } from "@/lib/vendor/mutations/dispatch";

export const dynamic = "force-dynamic";

const VENDOR_MUTATION_WINDOW_MS = 15 * 60 * 1000;
const MAX_VENDOR_MUTATIONS_PER_USER = 120;
const MAX_VENDOR_MUTATIONS_PER_IP = 180;

function clientIp(req: Request): string | null {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim() || null;
  return req.headers.get("x-real-ip") ?? null;
}

async function tooManyVendorMutations(userId: number | null, ip: string | null): Promise<boolean> {
  const since = new Date(Date.now() - VENDOR_MUTATION_WINDOW_MS);
  if (userId != null) {
    const [byUser] = await db
      .select({ n: count() })
      .from(authEvents)
      .where(and(eq(authEvents.identifier, `vendor:mut:${userId}`), gte(authEvents.createdAt, since)));
    if (Number(byUser?.n ?? 0) >= MAX_VENDOR_MUTATIONS_PER_USER) return true;
  }
  if (ip) {
    const [byIp] = await db
      .select({ n: count() })
      .from(authEvents)
      .where(and(eq(authEvents.identifier, `vendor:mut:ip:${ip}`), gte(authEvents.createdAt, since)));
    if (Number(byIp?.n ?? 0) >= MAX_VENDOR_MUTATIONS_PER_IP) return true;
  }
  return false;
}

async function recordVendorMutation(userId: number | null, ip: string | null) {
  try {
    if (userId != null) await db.insert(authEvents).values({ identifier: `vendor:mut:${userId}`, ip, success: true, userId });
    if (ip) await db.insert(authEvents).values({ identifier: `vendor:mut:ip:${ip}`, ip, success: true, userId });
  } catch {
    /* best effort */
  }
}

async function myStore() {
  return getMyVendorStore();
}

export async function GET() {
  const auth = await myStore();
  if (auth.error) return NextResponse.json({ ok: false, error: auth.error }, { status: 403 });
  return getVendorDashboard(auth.store!);
}

export async function POST(req: Request) {
  const csrf = rejectCrossSite(req);
  if (csrf) return csrf;
  const ip = clientIp(req);
  const preAuthUser = await getSessionUser().catch(() => null);
  if (await tooManyVendorMutations(preAuthUser?.id ?? null, ip)) {
    return NextResponse.json({ ok: false, error: "Too many requests. Please try again later." }, { status: 429 });
  }
  const auth = await myStore();
  if (auth.error) return NextResponse.json({ ok: false, error: auth.error }, { status: 403 });
  const store = auth.store!;

  let body: Record<string, unknown> = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Bad request" }, { status: 400 });
  }
  const action = String(body.action ?? "");
  await recordVendorMutation(auth.user?.id ?? preAuthUser?.id ?? null, ip);

  const res = await dispatchVendorMutation(action, store, auth.user!, body, req);
  if (!res) return NextResponse.json({ ok: false, error: "Unknown action" }, { status: 400 });
  return res;
}
