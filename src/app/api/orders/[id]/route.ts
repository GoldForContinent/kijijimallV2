import { NextResponse } from "next/server";
import { db } from "@/db";
import { orders, stores, riders } from "@/db/schema";
import { eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const numId = Number(id);
  if (!Number.isInteger(numId)) return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });

  const [order] = await db.select().from(orders).where(eq(orders.id, numId));
  if (!order) return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });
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
