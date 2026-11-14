import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { orderPayments, orders, stores } from "@/db/schema";
import { canSeeOrder } from "@/lib/orderAccess";
import { rejectCrossSite } from "@/lib/csrf";

export const dynamic = "force-dynamic";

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

  return NextResponse.json({ ok: true, data: { claimed: true } });
}
