import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { orders, riders } from "@/db/schema";
import { canSeeOrder } from "@/lib/orderAccess";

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
    },
    rider,
  });
}
