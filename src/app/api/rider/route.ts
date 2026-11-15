import { NextResponse } from "next/server";
import { db } from "@/db";
import { adminAuditLog, authEvents, orders, riders, stores, zones } from "@/db/schema";
import { and, asc, count, desc, eq, gte, lt, or, sql } from "drizzle-orm";
import { getAdminViewMode } from "@/lib/adminView";
import { getSessionUser } from "@/lib/session";
import { rejectCrossSite } from "@/lib/csrf";

export const dynamic = "force-dynamic";

const OTP_WINDOW_MS = 15 * 60 * 1000;
const MAX_OTP_FAILURES_PER_RIDER = 10;
const MAX_OTP_FAILURES_PER_IP = 30;
const OTP_EVENT_RETENTION_MS = 7 * 24 * 60 * 60 * 1000;
const RIDER_MUTATION_WINDOW_MS = 15 * 60 * 1000;
const MAX_RIDER_MUTATIONS_PER_USER = 180;
const MAX_RIDER_MUTATIONS_PER_IP = 240;

function clientIp(req: Request): string | null {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim() || null;
  return req.headers.get("x-real-ip") ?? null;
}

async function tooManyOtpAttempts(riderIdentifier: string, ip: string | null): Promise<boolean> {
  const since = new Date(Date.now() - OTP_WINDOW_MS);

  const [byRider] = await db
    .select({ n: count() })
    .from(authEvents)
    .where(
      and(
        eq(authEvents.identifier, riderIdentifier),
        eq(authEvents.success, false),
        gte(authEvents.createdAt, since)
      )
    );
  if (Number(byRider?.n ?? 0) >= MAX_OTP_FAILURES_PER_RIDER) return true;

  if (ip) {
    const [byIp] = await db
      .select({ n: count() })
      .from(authEvents)
      .where(and(eq(authEvents.ip, ip), eq(authEvents.success, false), gte(authEvents.createdAt, since)))
      .catch(() => [{ n: 0 }] as any);
    if (Number(byIp?.n ?? 0) >= MAX_OTP_FAILURES_PER_IP) return true;
  }
  return false;
}

async function recordOtpEvent(identifier: string, ip: string | null, success: boolean, userId: number | null) {
  try {
    await db.insert(authEvents).values({ identifier, ip, success, userId });
    if (Math.random() < 0.05) {
      await db.delete(authEvents).where(lt(authEvents.createdAt, new Date(Date.now() - OTP_EVENT_RETENTION_MS)));
    }
  } catch (e) {
    console.warn("[rider] otp event log failed:", (e as Error).message);
  }
}

async function tooManyRiderMutations(userId: number | null, ip: string | null): Promise<boolean> {
  const since = new Date(Date.now() - RIDER_MUTATION_WINDOW_MS);
  if (userId != null) {
    const [byUser] = await db
      .select({ n: count() })
      .from(authEvents)
      .where(and(eq(authEvents.identifier, `rider:mut:${userId}`), gte(authEvents.createdAt, since)));
    if (Number(byUser?.n ?? 0) >= MAX_RIDER_MUTATIONS_PER_USER) return true;
  }
  if (ip) {
    const [byIp] = await db
      .select({ n: count() })
      .from(authEvents)
      .where(and(eq(authEvents.identifier, `rider:mut:ip:${ip}`), gte(authEvents.createdAt, since)));
    if (Number(byIp?.n ?? 0) >= MAX_RIDER_MUTATIONS_PER_IP) return true;
  }
  return false;
}

async function recordRiderMutation(userId: number | null, ip: string | null) {
  try {
    if (userId != null) await db.insert(authEvents).values({ identifier: `rider:mut:${userId}`, ip, success: true, userId });
    if (ip) await db.insert(authEvents).values({ identifier: `rider:mut:ip:${ip}`, ip, success: true, userId });
  } catch {
    /* best effort */
  }
}

async function myRider(opts?: { forMutation?: boolean }) {
  const user = await getSessionUser();
  if (!user) return { error: "Not signed in" as const, user: null, rider: null, assumedByAdmin: false };

  if (user.role === "admin") {
    // Admin rider access must be explicit (admin view switched to rider), not implicit.
    const view = await getAdminViewMode().catch(() => "admin" as const);
    if (view !== "rider") {
      return {
        error: "Switch to rider view to access rider tools." as const,
        user,
        rider: null,
        assumedByAdmin: false,
      };
    }
    const [r] = await db.select().from(riders).where(eq(riders.isActive, true)).orderBy(sql`id`).limit(1);
    if (!r) return { error: "No active rider profile available" as const, user, rider: null, assumedByAdmin: false };
    if (opts?.forMutation) {
      try {
        await db.insert(adminAuditLog).values({
          actorId: user.id,
          actorName: user.name,
          action: "riderAssume",
          targetType: "rider",
          targetId: r.id,
          meta: { mode: "admin_view_rider" },
        });
      } catch {
        /* best effort */
      }
    }
    return { error: null, user, rider: r, assumedByAdmin: true };
  }

  if (user.role !== "rider") return { error: "Riders only" as const, user, rider: null, assumedByAdmin: false };

  const [r] = await db.select().from(riders).where(eq(riders.userId, user.id));
  if (r) return { error: null, user, rider: r, assumedByAdmin: false };

  // Fallback by phone match for rider accounts (demo/legacy linking). Never auto-bind for admins.
  if (user.phone) {
    const [r2] = await db.select().from(riders).where(eq(riders.phone, user.phone)).limit(1);
    if (r2) {
      await db.update(riders).set({ userId: user.id }).where(eq(riders.id, r2.id));
      return { error: null, user, rider: r2, assumedByAdmin: false };
    }
  }

  return { error: "No rider profile linked to this account" as const, user, rider: null, assumedByAdmin: false };
}

export async function GET() {
  const auth = await myRider();
  if (auth.error) return NextResponse.json({ ok: false, error: auth.error }, { status: 403 });
  const rider = auth.rider!;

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
        locationUpdatedAt: rider.locationUpdatedAt
          ? rider.locationUpdatedAt.toISOString()
          : null,
      },
      jobs,
      pool,
      stores: Object.fromEntries(storeMap),
      stats,
    },
  });
}

export async function POST(req: Request) {
  const csrf = rejectCrossSite(req);
  if (csrf) return csrf;
  const ip = clientIp(req);
  const preAuth = await getSessionUser().catch(() => null);
  if (await tooManyRiderMutations(preAuth?.id ?? null, ip)) {
    return NextResponse.json({ ok: false, error: "Too many requests. Please try again later." }, { status: 429 });
  }
  const auth = await myRider({ forMutation: true });
  if (auth.error) return NextResponse.json({ ok: false, error: auth.error }, { status: 403 });
  const rider = auth.rider!;
  const riderOtpIdentifier = `deliveryOtp:rider:${auth.user?.id ?? rider.userId ?? rider.id}`;

  let body: Record<string, unknown> = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Bad request" }, { status: 400 });
  }
  const action = String(body.action ?? "");
  const ok = () => NextResponse.json({ ok: true });
  await recordRiderMutation(auth.user?.id ?? preAuth?.id ?? rider.userId ?? null, ip);

  if (action === "acceptJob") {
    const orderId = Number(body.orderId);
    const [o] = await db.select().from(orders).where(eq(orders.id, orderId));
    if (!o) return NextResponse.json({ ok: false, error: "Order not found" }, { status: 404 });
    if (o.status !== "ready") return NextResponse.json({ ok: false, error: "Order not ready to pick up" }, { status: 400 });
    if (o.riderId && o.riderId !== rider.id) return NextResponse.json({ ok: false, error: "Already claimed by another rider" }, { status: 409 });
    if (o.zoneId !== rider.zoneId) return NextResponse.json({ ok: false, error: "Outside your zone" }, { status: 400 });

    const log: any[] = Array.isArray(o.statusLog) ? [...o.statusLog] : [];
    log.push({ status: "on_the_way", at: new Date().toISOString(), note: `Picked up by rider ${rider.name}` });
    await db
      .update(orders)
      .set({ riderId: rider.id, status: "on_the_way", statusLog: log, updatedAt: new Date() })
      .where(eq(orders.id, o.id));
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
      await recordOtpEvent(riderOtpIdentifier, ip, false, auth.user?.id ?? rider.userId ?? null);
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
    const lat = String(body.latitude ?? "").trim();
    const lng = String(body.longitude ?? "").trim();
    if (!lat || !lng) return NextResponse.json({ ok: false, error: "latitude and longitude required" }, { status: 400 });
    await db
      .update(riders)
      .set({ latitude: lat, longitude: lng, locationUpdatedAt: new Date() })
      .where(eq(riders.id, rider.id));
    return ok();
  }

  return NextResponse.json({ ok: false, error: "Unknown action" }, { status: 400 });
}
