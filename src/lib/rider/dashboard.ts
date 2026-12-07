import { NextResponse } from "next/server";
import { and, asc, desc, eq, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { orders, riders, stores, zones } from "@/db/schema";

export async function getRiderDashboard(rider: typeof riders.$inferSelect) {
  const [zone] = await db.select().from(zones).where(eq(zones.id, rider.zoneId));
  const myOrders = await db
    .select()
    .from(orders)
    .where(or(eq(orders.riderId, rider.id)))
    .orderBy(desc(orders.updatedAt), desc(orders.createdAt))
    .limit(60);

  const jobs = myOrders.map((o) => {
    const items = Array.isArray(o.items) ? o.items : [];
    const count = items.reduce((s: number, it: any) => s + Number(it.qty || 0), 0);
    return {
      id: o.id,
      orderNo: o.orderNo,
      storeId: o.storeId,
      flowType: o.flowType,
      status: o.status,
      customerName: o.customerName,
      customerPhone: o.customerPhone,
      address: o.address ?? "",
      dropOffLat: o.dropOffLat ?? null,
      dropOffLng: o.dropOffLng ?? null,
      notes: o.notes ?? "",
      items,
      itemCount: count,
      subtotal: o.subtotal,
      deliveryFee: o.deliveryFee,
      total: o.total,
      paymentMethod: o.paymentMethod,
      paymentStatus: o.paymentStatus,
      deliveryOtp: o.deliveryOtp,
      statusLog: o.statusLog ?? [],
      createdAt: o.createdAt.toISOString(),
      updatedAt: o.updatedAt ? o.updatedAt.toISOString() : o.createdAt.toISOString(),
    };
  });

  const available = await db
    .select()
    .from(orders)
    .where(and(eq(orders.zoneId, rider.zoneId), eq(orders.status, "ready"), sql`${orders.riderId} is null`))
    .orderBy(asc(orders.createdAt))
    .limit(20);

  const pool = available.map((o) => {
    const items = Array.isArray(o.items) ? o.items : [];
    const count = items.reduce((s: number, it: any) => s + Number(it.qty || 0), 0);
    return {
      id: o.id,
      orderNo: o.orderNo,
      storeId: o.storeId,
      flowType: o.flowType,
      status: o.status,
      customerName: o.customerName,
      customerPhone: o.customerPhone,
      address: o.address ?? "",
      dropOffLat: o.dropOffLat ?? null,
      dropOffLng: o.dropOffLng ?? null,
      notes: o.notes ?? "",
      items,
      itemCount: count,
      subtotal: o.subtotal,
      deliveryFee: o.deliveryFee,
      total: o.total,
      paymentMethod: o.paymentMethod,
      paymentStatus: o.paymentStatus,
      createdAt: o.createdAt.toISOString(),
    };
  });

  const storeMap = new Map<number, { name: string; slug: string; phone: string }>();
  const storeIds = [...new Set([...jobs.map((j) => j.storeId), ...pool.map((p) => p.storeId)])];
  for (const sid of storeIds) {
    const [s] = await db.select().from(stores).where(eq(stores.id, sid));
    if (s) storeMap.set(s.id, { name: s.name, slug: s.slug, phone: s.phone ?? "" });
  }

  const stats = {
    active: jobs.filter((j) => ["ready", "on_the_way"].includes(j.status)).length,
    delivering: jobs.filter((j) => j.status === "on_the_way").length,
    completedToday: jobs.filter((j) => {
      if (j.status !== "delivered") return false;
      const d = new Date(j.updatedAt);
      const now = new Date();
      return d.toDateString() === now.toDateString();
    }).length,
    codDue: jobs
      .filter((j) => j.status === "delivered" && j.paymentMethod === "cod" && j.paymentStatus !== "paid")
      .reduce((sum, j) => sum + j.total, 0),
  };

  return NextResponse.json({
    ok: true,
    data: {
      rider: {
        id: rider.id,
        name: rider.name,
        phone: rider.phone,
        zoneId: rider.zoneId,
        zoneName: zone?.name ?? "Zone",
        isActive: rider.isActive,
        jobsCount: rider.jobsCount,
        latitude: rider.latitude ?? null,
        longitude: rider.longitude ?? null,
        locationUpdatedAt: rider.locationUpdatedAt ? rider.locationUpdatedAt.toISOString() : null,
      },
      jobs,
      pool,
      stores: Object.fromEntries(storeMap),
      stats,
    },
  });
}
