import { and, count, desc, eq, gte } from "drizzle-orm";
import { clientIp } from "@/lib/clientIp";
import { db } from "@/db";
import { authEvents, orderPayments, orders, stores } from "@/db/schema";
import { canSeeOrder } from "@/lib/orderAccess";
import { storePaymentDetails } from "@/lib/storePayment";
import { getSessionUser } from "@/lib/session";

const CLAIM_WINDOW_MS = 60 * 60 * 1000;
const MAX_CLAIMS_PER_IP = 20;
const MAX_CLAIMS_PER_ORDER = 8;

export { clientIp };

export async function tooManyPaymentClaims(orderId: number, ip: string | null): Promise<boolean> {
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

export async function recordPaymentClaim(orderId: number, ip: string | null, userId: number | null) {
  try {
    await db.insert(authEvents).values({ identifier: `payclaim:order:${orderId}`, ip, success: true, userId });
    if (ip) await db.insert(authEvents).values({ identifier: `payclaim:ip:${ip}`, ip, success: true, userId });
  } catch {
    /* best effort */
  }
}

export type PaymentClaimInput = { orderId?: number; code?: string; t?: string };
export type PaymentClaimResult =
  | { ok: false; status: number; error: string }
  | { ok: true; data: { alreadyPaid: true } | { claimed: true } };

export async function claimOrderPayment(input: PaymentClaimInput, ip: string | null): Promise<PaymentClaimResult> {
  const orderId = Number(input.orderId);
  if (!Number.isInteger(orderId) || orderId <= 0) {
    return { ok: false, status: 400, error: "Bad order id" };
  }

  const code = String(input.code ?? "").trim();
  if (code.length < 4 || code.length > 40) {
    return { ok: false, status: 400, error: "Enter the M-Pesa confirmation code from your phone" };
  }

  if (await tooManyPaymentClaims(orderId, ip)) {
    return { ok: false, status: 429, error: "Too many payment claims. Please try again later." };
  }

  const [order] = await db.select().from(orders).where(eq(orders.id, orderId));
  if (!order) return { ok: false, status: 404, error: "Order not found" };

  /* Only someone who can see the order may claim payment for it. */
  if (!(await canSeeOrder(order, input.t ?? null))) {
    return { ok: false, status: 404, error: "Order not found" };
  }

  if (order.paymentStatus === "paid") {
    return { ok: true, data: { alreadyPaid: true } };
  }

  const [store] = await db.select().from(stores).where(eq(stores.id, order.storeId));
  const paymentDetails = store ? storePaymentDetails(store) : null;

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
      payTo: paymentDetails?.payTo ?? store?.mpesaTill ?? store?.phone ?? null,
      providerRef: code,
      claimedAt: new Date(),
      verification: "claimed",
    });
    await db
      .update(orders)
      .set({ paymentReference: code, updatedAt: new Date() })
      .where(eq(orders.id, order.id));
    const claimUser = await getSessionUser().catch(() => null);
    await recordPaymentClaim(order.id, ip, claimUser?.id ?? null);
    return { ok: true, data: { claimed: true } };
  }

  await db
    .update(orderPayments)
    .set({
      providerRef: code,
      claimedAt: new Date(),
      verification: payment.verification === "vendor_confirmed" ? "vendor_confirmed" : "claimed",
      payTo: payment.payTo ?? paymentDetails?.payTo ?? store?.mpesaTill ?? store?.phone ?? null,
    })
    .where(eq(orderPayments.id, payment.id));

  await db
    .update(orders)
    .set({ paymentReference: code, updatedAt: new Date() })
    .where(eq(orders.id, order.id));

  const claimUser = await getSessionUser().catch(() => null);
  await recordPaymentClaim(order.id, ip, claimUser?.id ?? null);

  return { ok: true, data: { claimed: true } };
}
