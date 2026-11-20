import { NextResponse } from "next/server";
import { db } from "@/db";
import { orders, products, stores, riders } from "@/db/schema";
import { and, eq, sql } from "drizzle-orm";
import { getSessionUser } from "@/lib/session";
import { normalisePhone } from "@/lib/auth";
import { canSeeOrder } from "@/lib/orderAccess";
import { notifyByPhone } from "@/lib/notify";
import { rejectCrossSite } from "@/lib/csrf";

export const dynamic = "force-dynamic";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const numId = Number(id);
  if (!Number.isInteger(numId)) return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });

  const [order] = await db.select().from(orders).where(eq(orders.id, numId));
  if (!order) return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });

  /* Private details (delivery code, address, phone) are only for the customer
     holding the tracking token, the account that placed it, admin, or rider. */
  const token = new URL(req.url).searchParams.get("t");
  if (!(await canSeeOrder(order, token))) {
    return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });
  }
  const [store] = await db.select().from(stores).where(eq(stores.id, order.storeId));
  const rider = order.riderId
    ? (await db.select().from(riders).where(eq(riders.id, order.riderId)))[0] ?? null
    : null;

  return NextResponse.json({
    ok: true,
    data: {
      id: order.id,
      orderNo: order.orderNo,
      status: order.status,
      flowType: order.flowType,
      items: order.items,
      subtotal: order.subtotal,
      deliveryFee: order.deliveryFee,
      total: order.total,
      paymentMethod: order.paymentMethod,
      paymentStatus: order.paymentStatus,
      address: order.address ?? "",
      notes: order.notes ?? "",
      deliveryOtp: order.deliveryOtp,
      createdAt: order.createdAt.toISOString(),
      statusLog: order.statusLog,
      store: store ? { name: store.name, slug: store.slug, phone: store.phone ?? "", isVerified: store.isVerified } : null,
      rider: rider ? { name: rider.name, phone: rider.phone } : null,
    },
  });
}

/**
 * Customer cancellation — allowed only before the store hands the order off
 * (status = placed | accepted). Restocks items and notifies the store.
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const csrf = rejectCrossSite(req);
  if (csrf) return csrf;
  const { id } = await params;
  const numId = Number(id);
  if (!Number.isInteger(numId)) return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });

  let body: { action?: string; reason?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Bad request" }, { status: 400 });
  }
  if (body.action !== "cancel") return NextResponse.json({ ok: false, error: "Unknown action" }, { status: 400 });

  const user = await getSessionUser();
  if (!user) return NextResponse.json({ ok: false, error: "Sign in to cancel this order." }, { status: 401 });

  const [order] = await db.select().from(orders).where(eq(orders.id, numId));
  if (!order) return NextResponse.json({ ok: false, error: "Order not found" }, { status: 404 });

  const sameCustomer =
    !!order.customerPhone &&
    !!user.phone &&
    normalisePhone(order.customerPhone) === normalisePhone(user.phone);
  if (!sameCustomer && user.role !== "admin") {
    return NextResponse.json({ ok: false, error: "This order doesn't belong to you." }, { status: 403 });
  }

  if (!["placed", "accepted"].includes(order.status)) {
    return NextResponse.json(
      { ok: false, error: "This order can no longer be cancelled. It is already being prepared or on its way." },
      { status: 409 }
    );
  }

  const reason = typeof body.reason === "string" ? body.reason.trim().slice(0, 200) : "";
  const log = [
    ...order.statusLog,
    {
      status: "cancelled",
      at: new Date().toISOString(),
      note: reason ? `Cancelled by customer: ${reason}` : "Cancelled by customer",
    },
  ];

  /* restock (mirror of the stock decrement at checkout) */
  for (const item of order.items ?? []) {
    if (!item.productId) continue;
    // deals don't restock a product row — the deal's stock counters are separate
    if (item.dealId) continue;
    await db
      .update(products)
      .set({ stock: sql`${products.stock} + ${item.qty}` })
      .where(and(eq(products.id, item.productId), eq(products.storeId, order.storeId)));
  }

  await db
    .update(orders)
    .set({ status: "cancelled", statusLog: log, updatedAt: new Date() })
    .where(eq(orders.id, numId));

  const [store] = await db.select().from(stores).where(eq(stores.id, order.storeId));
  if (store?.phone) {
    void notifyByPhone(
      store.phone,
      "Order cancelled",
      `${order.orderNo} was cancelled by the customer.`,
      `/vendor/orders?order=${numId}`
    );
  }

  return NextResponse.json({ ok: true, orderNo: order.orderNo });
}
