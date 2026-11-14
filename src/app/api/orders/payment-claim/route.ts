import { NextResponse } from "next/server";
import { and, count, desc, eq, gte } from "drizzle-orm";
import { db } from "@/db";
import { authEvents, orderPayments, orders, stores } from "@/db/schema";
import { canSeeOrder } from "@/lib/orderAccess";
import { getSessionUser } from "@/lib/session";
import { rejectCrossSite } from "@/lib/csrf";

export const dynamic = "force-dynamic";

const CLAIM_WINDOW_MS = 60 * 60 * 1000;
const MAX_CLAIMS_PER_IP = 20;
const MAX_CLAIMS_PER_ORDER = 8;

function clientIp(req: Request): string | null {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim() || null;
  return req.headers.get("x-real-ip") ?? null;
}

async function tooManyPaymentClaims(orderId: number, ip: string | null): Promise<boolean> {
  const since = new Date(Date.now() - CLAIM_WINDOW_MS);
  const [byOrder] = await db
    .select({ n: count() })
    .from(authEvents)
    .where(and(eq(authEvents.identifier, `payclaim:order:${orderId}`), gte(authEvents.createdAt, since)));
  if (Number(byOrder?.n ?? 0) >= MAX_CLAIMS_PER_ORDER) return true;
  if (ip) {
    const [byIp] = await db
      .select({ n: count() })
      .from(authEvents)
      .where(and(eq(authEvents.identifier, `payclaim:ip:${ip}`), gte(authEvents.createdAt, since)));
    if (Number(byIp?.n ?? 0) >= MAX_CLAIMS_PER_IP) return true;
  }
  return false;
}

async function recordPaymentClaim(orderId: number, ip: string | null, userId: number | null) {
  try {
    await db.insert(authEvents).values({ identifier: `payclaim:order:${orderId}`, ip, success: true, userId });
    if (ip) await db.insert(authEvents).values({ identifier: `payclaim:ip:${ip}`, ip, success: true, userId });
  } catch {
    /* best effort */
  }
}

/* ==========================================================================
   "I have paid".

   The customer's money goes straight to the vendor's M-Pesa till, so the
   platform cannot see it happen. What it can do is record the claim: the
   M-Pesa confirmation code the customer got from Safaricom, and when they
   said they paid. The vendor then checks their own statement and confirms.

   The code is a cross-check, not proof — the vendor's statement is the
   evidence. That is recorded too, with who confirmed and when.
   ========================================================================== */

export async function POST(req: Request) {
  const csrf = rejectCrossSite(req);
  if (csrf) return csrf;
  let body: { orderId?: number; code?: string; t?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Bad request" }, { status: 400 });
  }

  const orderId = Number(body.orderId);
  if (!Number.isInteger(orderId) || orderId <= 0) {
    return NextResponse.json({ ok: false, error: "Bad order id" }, { status: 400 });
  }

  const code = String(body.code ?? "").trim();
  if (code.length < 4 || code.length > 40) {
    return NextResponse.json(
      { ok: false, error: "Enter the M-Pesa confirmation code from your phone" },
      { status: 400 }
    );
  }

  const ip = clientIp(req);
  if (await tooManyPaymentClaims(orderId, ip)) {
    return NextResponse.json({ ok: false, error: "Too many payment claims. Please try again later." }, { status: 429 });
  }

  const [order] = await db.select().from(orders).where(eq(orders.id, orderId));
  if (!order) return NextResponse.json({ ok: false, error: "Order not found" }, { status: 404 });

  /* Only someone who can see the order may claim payment for it. */
  if (!(await canSeeOrder(order, body.t ?? null))) {
    return NextResponse.json({ ok: false, error: "Order not found" }, { status: 404 });
  }

  if (order.paymentStatus === "paid") {
    return NextResponse.json({ ok: true, data: { alreadyPaid: true } });
  }

  const [store] = await db.select().from(stores).where(eq(stores.id, order.storeId));

  const [payment] = await db
    .select()
    .from(orderPayments)
    .where(eq(orderPayments.orderId, order.id))
    .orderBy(desc(orderPayments.id))
    .limit(1);

  if (!payment) {
    /* no ledger row (an order placed before this existed) — open one */
    await db.insert(orderPayments).values({
      orderId: order.id,
      provider: "mpesa",
      method: "stk",
      amount: order.total,
      status: "pending",
      payTo: store?.mpesaTill ?? store?.phone ?? null,
      providerRef: code,
      claimedAt: new Date(),
      verification: "claimed",
    });
    const claimUser = await getSessionUser().catch(() => null);
    await recordPaymentClaim(order.id, ip, claimUser?.id ?? null);
    return NextResponse.json({ ok: true, data: { claimed: true } });
  }

  await db
    .update(orderPayments)
    .set({
      providerRef: code,
      claimedAt: new Date(),
      verification: payment.verification === "vendor_confirmed" ? "vendor_confirmed" : "claimed",
      payTo: payment.payTo ?? store?.mpesaTill ?? store?.phone ?? null,
    })
    .where(eq(orderPayments.id, payment.id));

  const claimUser = await getSessionUser().catch(() => null);
  await recordPaymentClaim(order.id, ip, claimUser?.id ?? null);

  return NextResponse.json({ ok: true, data: { claimed: true } });
}
