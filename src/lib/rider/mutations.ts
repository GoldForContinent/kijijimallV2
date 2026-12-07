import { NextResponse } from "next/server";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { orders, riders } from "@/db/schema";
import { notifyByPhone } from "@/lib/notify";
import { recordOtpEvent, tooManyOtpAttempts } from "./throttle";

const ok = () => NextResponse.json({ ok: true });

type User = { id: number; name?: string | null } | null;
type Rider = typeof riders.$inferSelect;

export async function dispatchRiderMutation(args: {
  action: string;
  body: Record<string, unknown>;
  rider: Rider;
  user: User;
  ip: string | null;
}): Promise<NextResponse | null> {
  const { action, body, rider, user, ip } = args;
  const riderOtpIdentifier = `deliveryOtp:rider:${user?.id ?? rider.userId ?? rider.id}`;

  if (action === "acceptJob") {
    const orderId = Number(body.orderId);
    const [o] = await db.select().from(orders).where(eq(orders.id, orderId));
    if (!o) return NextResponse.json({ ok: false, error: "Order not found" }, { status: 404 });
    if (!rider.isActive) return NextResponse.json({ ok: false, error: "Go on duty before claiming a delivery." }, { status: 400 });
    if (o.status !== "ready") return NextResponse.json({ ok: false, error: "Order not ready to pick up" }, { status: 400 });
    if (o.riderId && o.riderId !== rider.id) return NextResponse.json({ ok: false, error: "Already claimed by another rider" }, { status: 409 });
    if (o.zoneId !== rider.zoneId) return NextResponse.json({ ok: false, error: "Outside your zone" }, { status: 400 });

    const log: any[] = Array.isArray(o.statusLog) ? [...o.statusLog] : [];
    log.push({ status: "on_the_way", at: new Date().toISOString(), note: `Picked up by rider ${rider.name}` });
    await db
      .update(orders)
      .set({ riderId: rider.id, status: "on_the_way", statusLog: log, updatedAt: new Date() })
      .where(eq(orders.id, o.id));
    void notifyByPhone(
      o.customerPhone,
      "Rider on the way",
      `${rider.name} picked up ${o.orderNo} and is heading to you.`,
      `/order/${o.id}`
    );
    return ok();
  }

  if (action === "markOnWay") {
    const orderId = Number(body.orderId);
    const [o] = await db.select().from(orders).where(eq(orders.id, orderId));
    if (!o) return NextResponse.json({ ok: false, error: "Order not found" }, { status: 404 });
    if (o.riderId !== rider.id) return NextResponse.json({ ok: false, error: "Not your delivery" }, { status: 403 });
    if (o.status !== "ready") return NextResponse.json({ ok: false, error: "Order must be ready first" }, { status: 400 });
    const log: any[] = Array.isArray(o.statusLog) ? [...o.statusLog] : [];
    log.push({ status: "on_the_way", at: new Date().toISOString(), note: "Rider departed to deliver" });
    await db.update(orders).set({ status: "on_the_way", statusLog: log, updatedAt: new Date() }).where(eq(orders.id, o.id));
    return ok();
  }

  if (action === "deliverWithOtp") {
    const orderId = Number(body.orderId);
    const otp = String(body.otp ?? "").trim();

    if (await tooManyOtpAttempts(riderOtpIdentifier, ip)) {
      return NextResponse.json(
        { ok: false, error: "Too many failed delivery code attempts. Please wait a few minutes and try again." },
        { status: 429 }
      );
    }

    const [o] = await db.select().from(orders).where(eq(orders.id, orderId));
    if (!o) return NextResponse.json({ ok: false, error: "Order not found" }, { status: 404 });
    if (o.riderId !== rider.id) return NextResponse.json({ ok: false, error: "Not your delivery" }, { status: 403 });
    if (o.status !== "on_the_way") return NextResponse.json({ ok: false, error: "Mark on the way first" }, { status: 400 });

    const MAX_DELIVERY_OTP_ATTEMPTS = 5;
    const attempts = o.deliveryOtpAttempts ?? 0;
    if (o.deliveryOtpLockedAt || attempts >= MAX_DELIVERY_OTP_ATTEMPTS) {
      return NextResponse.json(
        { ok: false, error: "Delivery code locked after too many attempts. Contact support/admin for help." },
        { status: 423 }
      );
    }

    if (otp !== o.deliveryOtp) {
      await recordOtpEvent(riderOtpIdentifier, ip, false, user?.id ?? rider.userId ?? null);
      const nextAttempts = attempts + 1;
      const shouldLock = nextAttempts >= MAX_DELIVERY_OTP_ATTEMPTS;
      const failLog: any[] = Array.isArray(o.statusLog) ? [...o.statusLog] : [];
      failLog.push({
        status: o.status,
        at: new Date().toISOString(),
        note: shouldLock
          ? `Delivery code verification locked after ${nextAttempts} failed attempts`
          : `Wrong delivery code attempt (${nextAttempts}/${MAX_DELIVERY_OTP_ATTEMPTS})`,
      });
      await db
        .update(orders)
        .set({
          deliveryOtpAttempts: nextAttempts,
          deliveryOtpLockedAt: shouldLock ? new Date() : o.deliveryOtpLockedAt,
          statusLog: failLog,
          updatedAt: new Date(),
        })
        .where(eq(orders.id, o.id));
      return NextResponse.json(
        {
          ok: false,
          error: shouldLock
            ? "Delivery code locked after too many attempts. Contact support/admin for help."
            : "Wrong delivery code",
        },
        { status: shouldLock ? 423 : 400 }
      );
    }

    /* Delivery does not settle payment: the vendor confirms the M-Pesa/cash
       receipt on their dashboard. Setting paid here marked unpaid orders paid. */
    const log: any[] = Array.isArray(o.statusLog) ? [...o.statusLog] : [];
    log.push({ status: "delivered", at: new Date().toISOString(), note: `Delivered by ${rider.name}, OTP verified` });
    await db
      .update(orders)
      .set({
        status: "delivered",
        statusLog: log,
        deliveryOtpAttempts: 0,
        deliveryOtpLockedAt: null,
        updatedAt: new Date(),
      })
      .where(eq(orders.id, o.id));
    await db.update(riders).set({ jobsCount: sql`${riders.jobsCount} + 1` }).where(eq(riders.id, rider.id));
    void notifyByPhone(
      o.customerPhone,
      "Order delivered",
      `${o.orderNo} was delivered. Asante for shopping on PataKaribu.`,
      `/order/${o.id}`
    );
    return ok();
  }

  if (action === "toggleDuty") {
    await db.update(riders).set({ isActive: !rider.isActive }).where(eq(riders.id, rider.id));
    return ok();
  }

  if (action === "reportIssue") {
    const orderId = Number(body.orderId);
    const issueType = String(body.issueType ?? "").trim();
    const note = String(body.note ?? "").trim();
    if (!issueType) return NextResponse.json({ ok: false, error: "Issue type required" }, { status: 400 });

    const [o] = await db.select().from(orders).where(eq(orders.id, orderId));
    if (!o) return NextResponse.json({ ok: false, error: "Order not found" }, { status: 404 });
    if (o.riderId !== rider.id) return NextResponse.json({ ok: false, error: "Not your delivery" }, { status: 403 });

    const log: any[] = Array.isArray(o.statusLog) ? [...o.statusLog] : [];
    log.push({
      status: o.status,
      at: new Date().toISOString(),
      note: `[RIDER ISSUE] ${issueType}: ${note || "No details provided"} (reported by ${rider.name})`,
    });
    await db.update(orders).set({ statusLog: log, updatedAt: new Date() }).where(eq(orders.id, o.id));
    return ok();
  }

  if (action === "shareLocation") {
    const lat = Number(String(body.latitude ?? "").trim());
    const lng = Number(String(body.longitude ?? "").trim());
    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      Math.abs(lat) > 90 ||
      Math.abs(lng) > 180
    ) {
      return NextResponse.json({ ok: false, error: "A valid latitude and longitude are required" }, { status: 400 });
    }
    await db
      .update(riders)
      .set({ latitude: lat.toFixed(6), longitude: lng.toFixed(6), locationUpdatedAt: new Date() })
      .where(eq(riders.id, rider.id));
    return ok();
  }

  return null;
}
