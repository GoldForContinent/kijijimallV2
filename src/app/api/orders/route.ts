import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { orders, stores } from "@/db/schema";
import { notifyByPhone } from "@/lib/notify";
import { normalisePhone } from "@/lib/auth";
import { getSessionUser } from "@/lib/session";
import { rejectCrossSite } from "@/lib/csrf";
import { clientIp, placeCheckoutOrder, type OrderBody } from "@/lib/orders/checkout";
import { toOrderHistoryItems } from "@/lib/orders/mappers";
import { getSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

/** Account tab inline view + /orders history lookup by phone. */
export async function GET(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ ok: false, error: "Sign in first." }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const phoneParam = searchParams.get("phone");
  /* Only admins may look up an arbitrary phone; everyone else is pinned to the
     number on their own account, so ?phone= can't be used to read strangers'
     order history. */
  const phone = normalisePhone(user.role === "admin" && phoneParam ? phoneParam : (user.phone ?? ""));
  if (!phone) return NextResponse.json({ ok: true, data: [] });

  const rows = await db
    .select({
      id: orders.id,
      orderNo: orders.orderNo,
      total: orders.total,
      status: orders.status,
      createdAt: orders.createdAt,
      storeName: stores.name,
    })
    .from(orders)
    .innerJoin(stores, eq(orders.storeId, stores.id))
    .where(eq(orders.customerPhone, phone))
    .orderBy(desc(orders.createdAt))
    .limit(20);

  return NextResponse.json({
    ok: true,
    data: toOrderHistoryItems(rows),
  });
}

export async function POST(req: Request) {
  const csrf = rejectCrossSite(req);
  if (csrf) return csrf;
  let body: OrderBody;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Bad request" }, { status: 400 });
  }

  /* Checkout is account-only: an order must belong to a real customer so
     support, disputes, and order history have a verifiable identity. */
  const customerUser = await getSessionUser().catch(() => null);
  if (!customerUser) {
    return NextResponse.json({ ok: false, error: "Sign in to place an order." }, { status: 401 });
  }
  const settings = await getSettings();

  const result = await placeCheckoutOrder({
    body,
    ip: clientIp(req),
    customerUserId: customerUser.id,
    payOnDeliveryEnabled: settings.payOnDeliveryEnabled,
  });

  if (!result.ok) return NextResponse.json({ ok: false, error: result.error }, { status: result.status });

  void notifyByPhone(
    result.customerPhone,
    "Order placed",
    `${result.storeName} order ${result.orderNo}, KSh ${result.total}. We'll update you as it moves.`,
    `/order/${result.orderId}?t=${result.token}`
  );

  /* The OTP is deliberately NOT returned here — it lives behind the tracking
     token so that guessing an order id exposes nothing. */
  return NextResponse.json({
    ok: true,
    id: result.orderId,
    orderNo: result.orderNo,
    total: result.total,
    token: result.token,
  });
}
