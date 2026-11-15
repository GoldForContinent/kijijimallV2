import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { codSettlements, orders, riders, users, zones } from "@/db/schema";
import type { StatusEntry } from "@/db/schema";
import { adminOk, auditAdminAction, type AdminUser } from "@/lib/adminApi";

const ok = () => adminOk();

export async function handleOrderStatus(admin: AdminUser, body: Record<string, unknown>) {
  const orderId = Number(body.id);
  const newStatus = String(body.status ?? "") as
    | "placed"
    | "accepted"
    | "preparing"
    | "ready"
    | "on_the_way"
    | "delivered"
    | "cancelled"
    | "rejected";
  const note = String(body.note ?? "");

  const [existing] = await db.select().from(orders).where(eq(orders.id, orderId));
  if (!existing) return NextResponse.json({ ok: false, error: "Order not found" }, { status: 404 });

  const log: StatusEntry[] = Array.isArray(existing.statusLog) ? [...existing.statusLog] : [];
  log.push({
    status: newStatus,
    at: new Date().toISOString(),
    note: note || `Status changed by admin (${admin.name})`,
  });

  const updateData: {
    status: typeof newStatus;
    statusLog: StatusEntry[];
    updatedAt: Date;
  } = {
    status: newStatus,
    statusLog: log,
    updatedAt: new Date(),
  };
  /* Delivering an order does not mean it was paid. Payment is confirmed
     separately by the vendor (markPaid) after the M-Pesa/cash receipt. */

  await db.update(orders).set(updateData).where(eq(orders.id, orderId));
  await auditAdminAction(admin, "orderStatus", "order", orderId, { status: newStatus, note });
  return ok();
}

export async function handleOrderOverrideOtp(admin: AdminUser, body: Record<string, unknown>) {
  const orderId = Number(body.id);
  const reason = String(body.reason ?? "").trim();
  if (reason.length < 3) {
    return NextResponse.json({ ok: false, error: "Please enter an override justification (min 3 chars)" }, { status: 400 });
  }

  const [existing] = await db.select().from(orders).where(eq(orders.id, orderId));
  if (!existing) return NextResponse.json({ ok: false, error: "Order not found" }, { status: 404 });

  const log: StatusEntry[] = Array.isArray(existing.statusLog) ? [...existing.statusLog] : [];
  log.push({
    status: "delivered",
    at: new Date().toISOString(),
    note: `[ADMIN OTP OVERRIDE] ${reason} (authorized by ${admin.name})`,
  });

  await db
    .update(orders)
    .set({
      status: "delivered",
      statusLog: log,
      updatedAt: new Date(),
    })
    .where(eq(orders.id, orderId));
  await auditAdminAction(admin, "orderOverrideOtp", "order", orderId, { reason });
  return ok();
}

export async function handleOrderAssignRider(admin: AdminUser, body: Record<string, unknown>) {
  const orderId = Number(body.id);
  const riderId = Number(body.riderId);

  const [existing] = await db.select().from(orders).where(eq(orders.id, orderId));
  if (!existing) return NextResponse.json({ ok: false, error: "Order not found" }, { status: 404 });

  const [rider] = await db.select().from(riders).where(eq(riders.id, riderId));
  if (!rider) return NextResponse.json({ ok: false, error: "Rider not found" }, { status: 404 });

  const log: StatusEntry[] = Array.isArray(existing.statusLog) ? [...existing.statusLog] : [];
  log.push({
    status: existing.status,
    at: new Date().toISOString(),
    note: `Assigned to rider ${rider.name} (${rider.phone}) by admin (${admin.name})`,
  });

  await db
    .update(orders)
    .set({
      riderId: rider.id,
      statusLog: log,
      updatedAt: new Date(),
    })
    .where(eq(orders.id, orderId));
  await auditAdminAction(admin, "orderAssignRider", "order", orderId, { riderId });
  return ok();
}

export async function handleRiderAdd(admin: AdminUser, body: Record<string, unknown>) {
  const name = String(body.name ?? "").trim();
  const phone = String(body.phone ?? "").trim();
  const zoneId = Number(body.zoneId);
  const createAccount = Boolean(body.createAccount);
  const username = String(body.username ?? "").trim().toLowerCase();
  if (name.length < 2) return NextResponse.json({ ok: false, error: "Name too short" }, { status: 400 });
  if (phone.length < 9) return NextResponse.json({ ok: false, error: "Invalid phone number" }, { status: 400 });

  const [zone] = await db.select().from(zones).where(eq(zones.id, zoneId));
  if (!zone) return NextResponse.json({ ok: false, error: "Zone not found" }, { status: 404 });

  const [rider] = await db
    .insert(riders)
    .values({
      name,
      phone,
      zoneId,
      isActive: true,
      jobsCount: 0,
    })
    .returning();

  if (createAccount) {
    if (username.length < 3 || !/^[a-z0-9_]+$/.test(username)) {
      return NextResponse.json({ ok: false, error: "Username needs at least 3 chars (letters/numbers/underscore)" }, { status: 400 });
    }
    const normPhone = phone.replace(/\D/g, "");
    const phoneCanon = normPhone.startsWith("254") ? "0" + normPhone.slice(3) : normPhone.startsWith("0") ? normPhone : normPhone.length === 9 ? "0" + normPhone : normPhone;
    const [phoneTaken, userTaken] = await Promise.all([
      db.select({ id: users.id }).from(users).where(eq(users.phone, phoneCanon)),
      db.select({ id: users.id }).from(users).where(eq(users.username, username)),
    ]);
    if (phoneTaken[0]) return NextResponse.json({ ok: false, error: "Phone already has an account" }, { status: 409 });
    if (userTaken[0]) return NextResponse.json({ ok: false, error: "Username taken" }, { status: 409 });
    const [u] = await db.insert(users).values({ name, username, phone: phoneCanon, role: "rider" }).returning();
    await db.update(riders).set({ userId: u.id }).where(eq(riders.id, rider.id));
  }

  await auditAdminAction(admin, "riderAdd", "rider", rider.id, { name, phone, accountCreated: createAccount });
  return ok();
}

export async function handleRiderToggle(admin: AdminUser, body: Record<string, unknown>) {
  const [r] = await db.select().from(riders).where(eq(riders.id, Number(body.id)));
  if (!r) return NextResponse.json({ ok: false, error: "Rider not found" }, { status: 404 });
  await db.update(riders).set({ isActive: !r.isActive }).where(eq(riders.id, r.id));
  await auditAdminAction(admin, "riderToggle", "rider", r.id, { isActive: !r.isActive });
  return ok();
}

export async function handleRiderCreateAccount(admin: AdminUser, body: Record<string, unknown>) {
  const riderId = Number(body.id);
  const username = String(body.username ?? "").trim().toLowerCase();
  if (username.length < 3 || !/^[a-z0-9_]+$/.test(username)) {
    return NextResponse.json({ ok: false, error: "Username needs at least 3 chars (letters/numbers/underscore)" }, { status: 400 });
  }
  const [r] = await db.select().from(riders).where(eq(riders.id, riderId));
  if (!r) return NextResponse.json({ ok: false, error: "Rider not found" }, { status: 404 });
  if (r.userId) return NextResponse.json({ ok: false, error: "Rider already has an account" }, { status: 409 });
  const normPhone = r.phone.replace(/\D/g, "");
  const phoneCanon = normPhone.startsWith("254") ? "0" + normPhone.slice(3) : normPhone.startsWith("0") ? normPhone : normPhone.length === 9 ? "0" + normPhone : normPhone;
  const [phoneTaken, userTaken] = await Promise.all([
    db.select({ id: users.id }).from(users).where(eq(users.phone, phoneCanon)),
    db.select({ id: users.id }).from(users).where(eq(users.username, username)),
  ]);
  if (phoneTaken[0]) return NextResponse.json({ ok: false, error: "Phone already has an account" }, { status: 409 });
  if (userTaken[0]) return NextResponse.json({ ok: false, error: "Username taken" }, { status: 409 });
  const [u] = await db.insert(users).values({ name: r.name, username, phone: phoneCanon, role: "rider" }).returning();
  await db.update(riders).set({ userId: u.id }).where(eq(riders.id, r.id));
  await auditAdminAction(admin, "riderCreateAccount", "rider", riderId, { userId: u.id, username });
  return ok();
}

export async function handleRiderSettleCod(admin: AdminUser, body: Record<string, unknown>) {
  const riderId = Number(body.id);
  const [r] = await db.select().from(riders).where(eq(riders.id, riderId));
  if (!r) return NextResponse.json({ ok: false, error: "Rider not found" }, { status: 404 });

  /* Recompute server-side instead of trusting the client's figure:
     outstanding = delivered COD total − everything already recorded. */
  const codOrders = await db
    .select()
    .from(orders)
    .where(
      and(
        eq(orders.riderId, riderId),
        eq(orders.status, "delivered"),
        eq(orders.paymentMethod, "cod")
      )
    );
  const collected = codOrders.reduce((sum, o) => sum + o.total, 0);
  const already = (await db.select().from(codSettlements).where(eq(codSettlements.riderId, riderId)))
    .reduce((sum, c) => sum + c.amount, 0);
  const outstanding = Math.max(0, collected - already);

  if (outstanding === 0) {
    await auditAdminAction(admin, "riderSettleCod", "rider", riderId, { amount: 0, note: "nothing outstanding" });
    return ok();
  }

  await db.insert(codSettlements).values({
    riderId,
    amount: outstanding,
    method: "mpesa",
    reference: typeof body.reference === "string" && body.reference.trim() ? body.reference.trim() : null,
    recordedBy: admin.id,
  });
  await auditAdminAction(admin, "riderSettleCod", "rider", riderId, { amount: outstanding, collected, already });
  return ok();
}
