import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { orderPayments, orders, riders, stores } from "@/db/schema";
import { canSeeOrder } from "@/lib/orderAccess";
import { storePaymentDetails } from "@/lib/storePayment";

export const dynamic = "force-dynamic";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const numId = Number(id);
  if (!Number.isInteger(numId)) {
    return NextResponse.json({ ok: false, error: "Bad order id" }, { status: 400 });
  }

  const [order] = await db.select().from(orders).where(eq(orders.id, numId));
  if (!order) {
    return NextResponse.json({ ok: false, error: "Order not found" }, { status: 404 });
  }

  /* Only the customer (via their link token, session phone) or admin / rider. */
  const token = new URL(req.url).searchParams.get("t");
  if (!(await canSeeOrder(order, token))) {
    return NextResponse.json({ ok: false, error: "Order not found" }, { status: 404 });
  }

  let rider = null;
  if (order.riderId) {
    const [r] = await db.select().from(riders).where(eq(riders.id, order.riderId));
    if (r) {
      rider = {
        id: r.id,
        name: r.name,
        phone: r.phone,
        latitude: r.latitude ?? null,
        longitude: r.longitude ?? null,
        locationUpdatedAt: r.locationUpdatedAt ? r.locationUpdatedAt.toISOString() : null,
      };
    }
  }

  /* Where the customer sends the money: straight to the vendor's till, and
     how far that payment has got (claimed -> vendor confirmed). */
  const [store] = await db.select().from(stores).where(eq(stores.id, order.storeId));
  const storePayment = store ? storePaymentDetails(store) : null;
  const [payment] = await db
    .select({
      status: orderPayments.status,
      verification: orderPayments.verification,
      providerRef: orderPayments.providerRef,
      claimedAt: orderPayments.claimedAt,
      confirmedAt: orderPayments.confirmedAt,
      payTo: orderPayments.payTo,
    })
    .from(orderPayments)
    .where(eq(orderPayments.orderId, order.id))
    .orderBy(desc(orderPayments.id))
    .limit(1);

  return NextResponse.json({
    ok: true,
    order: {
      id: order.id,
      orderNo: order.orderNo,
      status: order.status,
      address: order.address ?? "",
      dropOffLat: order.dropOffLat ?? null,
      dropOffLng: order.dropOffLng ?? null,
      deliveryOtp: order.deliveryOtp,
      customerPhone: order.customerPhone,
      paymentStatus: order.paymentStatus,
      paymentMethod: order.paymentMethod,
      paymentReference: order.paymentReference ?? null,
    },
    payment: {
      /* the goods go straight to the vendor; the delivery fee is the rider's */
      amountDue: order.subtotal,
      storeName: store?.name ?? "",
      payTo: payment?.payTo ?? storePayment?.payTo ?? "",
      accountName: storePayment?.accountName ?? "",
      instructions: storePayment?.instructions ?? "",
      method: order.paymentMethod === "cod" ? "cash" : order.paymentMethod,
      status: payment?.status ?? "pending",
      verification: payment?.verification ?? "unconfirmed",
      code: payment?.providerRef ?? null,
      claimedAt: payment?.claimedAt?.toISOString() ?? null,
      confirmedAt: payment?.confirmedAt?.toISOString() ?? null,
    },
    rider,
  });
}
