import { NextResponse } from "next/server";
import { db } from "@/db";
import { stores, vendorFeeLedger } from "@/db/schema";
import { eq } from "drizzle-orm";
import { dailyFeeLedger, recordVendorPayment, vendorFeeBalance } from "@/lib/fees";
import { adminOk, auditAdminAction, type AdminUser } from "@/lib/adminApi";

const ok = () => adminOk();

export async function handleStorePayoutMark(admin: AdminUser, body: Record<string, unknown>) {
  const storeId = Number(body.storeId);
  const [st] = await db.select().from(stores).where(eq(stores.id, storeId));
  if (!st) return NextResponse.json({ ok: false, error: "Store not found" }, { status: 404 });

  const balance = await vendorFeeBalance(storeId);
  const amount = body.status === "paid" ? balance.balance : 0;
  if (amount <= 0) {
    return NextResponse.json({ ok: false, error: "Nothing outstanding for this store" }, { status: 400 });
  }

  const result = await recordVendorPayment({
    storeId,
    amount,
    method: "mpesa",
    reference:
      typeof body.reference === "string" && body.reference.trim() ? body.reference.trim() : null,
    recordedBy: admin.id,
  });

  await auditAdminAction(admin, "storePayoutMark", "store", storeId, {
    amount,
    linesSettled: result.settledIds.length,
    reference: body.reference ?? null,
  });
  return ok();
}

export async function handleVendorFeePayment(admin: AdminUser, body: Record<string, unknown>) {
  const storeId = Number(body.storeId);
  const amount = Math.round(Number(body.amount));
  const method = String(body.method ?? "mpesa");
  if (!Number.isInteger(storeId) || storeId <= 0) {
    return NextResponse.json({ ok: false, error: "Pick a store" }, { status: 400 });
  }
  if (!Number.isFinite(amount) || amount <= 0) {
    return NextResponse.json({ ok: false, error: "Enter an amount" }, { status: 400 });
  }
  if (!["mpesa", "cash", "bank", "offset"].includes(method)) {
    return NextResponse.json({ ok: false, error: "Pick a valid method" }, { status: 400 });
  }
  const [st] = await db.select().from(stores).where(eq(stores.id, storeId));
  if (!st) return NextResponse.json({ ok: false, error: "Store not found" }, { status: 404 });

  const result = await recordVendorPayment({
    storeId,
    amount,
    method: method as "mpesa" | "cash" | "bank" | "offset",
    reference:
      typeof body.reference === "string" && body.reference.trim() ? body.reference.trim() : null,
    note: typeof body.note === "string" ? body.note.trim().slice(0, 300) : null,
    recordedBy: admin.id,
  });

  await auditAdminAction(admin, "vendorFeePayment", "store", storeId, {
    amount,
    method,
    linesSettled: result.settledIds.length,
    unapplied: result.remaining,
  });
  return NextResponse.json({ ok: true, data: { settled: result.settledIds.length, unapplied: result.remaining } });
}

export async function handleVendorFeeAdjust(admin: AdminUser, body: Record<string, unknown>) {
  const storeId = Number(body.storeId);
  const lineId = Number(body.id);
  /* the sub-action lives in `op`: `action` already carries the dispatch
     name ("vendorFeeAdjust") */
  const action = String(body.op ?? "");
  const reason = typeof body.reason === "string" ? body.reason.trim().slice(0, 300) : null;
  if (!["waive", "dispute", "reinstate"].includes(action)) {
    return NextResponse.json({ ok: false, error: "Unknown action" }, { status: 400 });
  }
  if (action !== "reinstate" && (!reason || reason.length < 3)) {
    return NextResponse.json({ ok: false, error: "Give a reason (min 3 characters)" }, { status: 400 });
  }
  const [line] = await db.select().from(vendorFeeLedger).where(eq(vendorFeeLedger.id, lineId));
  if (!line) return NextResponse.json({ ok: false, error: "Fee line not found" }, { status: 404 });
  if (line.storeId !== storeId) {
    return NextResponse.json({ ok: false, error: "That fee line is not for this store" }, { status: 400 });
  }

  const nextStatus =
    action === "waive" ? "waived" : action === "dispute" ? "disputed" : "accrued";
  await db
    .update(vendorFeeLedger)
    .set({ status: nextStatus, note: reason ?? line.note })
    .where(eq(vendorFeeLedger.id, lineId));

  await auditAdminAction(admin, `vendorFee${action}`, "store", storeId, {
    lineId,
    amount: line.platformFee,
    from: line.status,
    to: nextStatus,
    reason,
  });
  return ok();
}

export async function handleVendorFeeLedger(_admin: AdminUser, body: Record<string, unknown>) {
  const day = String(body.day ?? new Date().toISOString().slice(0, 10));
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) {
    return NextResponse.json({ ok: false, error: "Bad date" }, { status: 400 });
  }
  const rows = await dailyFeeLedger(day);
  return NextResponse.json({ ok: true, data: { day, rows } });
}

export async function handleStoreMonetization(admin: AdminUser, body: Record<string, unknown>) {
  const storeId = Number(body.storeId);
  if (!Number.isInteger(storeId) || storeId <= 0) {
    return NextResponse.json({ ok: false, error: "Store id required" }, { status: 400 });
  }
  const [st] = await db.select().from(stores).where(eq(stores.id, storeId));
  if (!st) return NextResponse.json({ ok: false, error: "Store not found" }, { status: 404 });

  const plans = ["markup", "commission", "subscription", "lead_fee", "free"] as const;
  const plan = String(body.plan ?? st.monetizationPlan ?? "markup") as (typeof plans)[number];
  if (!plans.includes(plan)) {
    return NextResponse.json({ ok: false, error: "Pick a valid plan" }, { status: 400 });
  }
  const clampInt = (v: unknown, min: number, max: number, fb: number) => {
    const n = Math.round(Number(v));
    return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fb;
  };

  const fromRaw = typeof body.planActiveFrom === "string" ? body.planActiveFrom.trim() : "";
  const untilRaw = typeof body.planActiveUntil === "string" ? body.planActiveUntil.trim() : "";
  const parseDate = (raw: string) => {
    if (!raw) return null;
    const d = new Date(raw);
    return Number.isNaN(d.getTime()) ? null : d;
  };
  const planActiveFrom = parseDate(fromRaw);
  const planActiveUntil = parseDate(untilRaw);
  if ((fromRaw && !planActiveFrom) || (untilRaw && !planActiveUntil)) {
    return NextResponse.json({ ok: false, error: "Invalid plan dates" }, { status: 400 });
  }
  if (planActiveFrom && planActiveUntil && planActiveUntil < planActiveFrom) {
    return NextResponse.json({ ok: false, error: "Plan end must be after start" }, { status: 400 });
  }

  await db
    .update(stores)
    .set({
      monetizationPlan: plan,
      markupPercent: clampInt(body.markupPercent, 0, 30, st.markupPercent ?? 5),
      markupFloorKes: clampInt(body.markupFloorKes, 0, 200, st.markupFloorKes ?? 5),
      markupCapKes: clampInt(body.markupCapKes, 0, 500, st.markupCapKes ?? 50),
      commissionPercent: clampInt(body.commissionPercent, 0, 30, st.commissionPercent ?? 3),
      subscriptionKes: clampInt(body.subscriptionKes, 0, 50000, st.subscriptionKes ?? 1500),
      subscriptionItemLimit: clampInt(body.subscriptionItemLimit, 10, 5000, st.subscriptionItemLimit ?? 200),
      bookingFeeKes: clampInt(body.bookingFeeKes, 0, 5000, st.bookingFeeKes ?? 80),
      planActiveFrom,
      planActiveUntil,
      planNotes: typeof body.planNotes === "string" ? body.planNotes.trim().slice(0, 500) : st.planNotes,
    })
    .where(eq(stores.id, storeId));
  await auditAdminAction(admin, "storeMonetization", "store", storeId, { plan });
  return ok();
}
