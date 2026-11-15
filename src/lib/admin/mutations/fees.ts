import { NextResponse } from "next/server";
import { db } from "@/db";
import { stores, vendorFeeLedger } from "@/db/schema";
import { eq } from "drizzle-orm";
import { dailyFeeLedger, recordVendorPayment, vendorFeeBalance } from "@/lib/fees";
import { adminOk, auditAdminAction, type AdminUser } from "@/lib/adminApi";
import { getInt, getNumber, getString, getTrimmedString, optionalString } from "./validate";

type FeeMethod = "mpesa" | "cash" | "bank" | "offset";
type MonetizationPlan = "markup" | "commission" | "subscription" | "lead_fee" | "free";

const ok = () => adminOk();

export async function handleStorePayoutMark(admin: AdminUser, body: Record<string, unknown>) {
  const input = {
    storeId: getInt(body, "storeId"),
    status: getString(body, "status"),
    reference: optionalString(body, "reference"),
  };
  const [st] = await db.select().from(stores).where(eq(stores.id, input.storeId));
  if (!st) return NextResponse.json({ ok: false, error: "Store not found" }, { status: 404 });

  const balance = await vendorFeeBalance(input.storeId);
  const amount = input.status === "paid" ? balance.balance : 0;
  if (amount <= 0) {
    return NextResponse.json({ ok: false, error: "Nothing outstanding for this store" }, { status: 400 });
  }

  const result = await recordVendorPayment({
    storeId: input.storeId,
    amount,
    method: "mpesa",
    reference: input.reference,
    recordedBy: admin.id,
  });

  await auditAdminAction(admin, "storePayoutMark", "store", input.storeId, {
    amount,
    linesSettled: result.settledIds.length,
    reference: input.reference ?? null,
  });
  return ok();
}

export async function handleVendorFeePayment(admin: AdminUser, body: Record<string, unknown>) {
  const input = {
    storeId: getInt(body, "storeId"),
    amount: Math.round(getNumber(body, "amount")),
    method: getString(body, "method", "mpesa"),
    reference: optionalString(body, "reference"),
    note: optionalString(body, "note", { maxLen: 300 }),
  };
  if (!Number.isInteger(input.storeId) || input.storeId <= 0) {
    return NextResponse.json({ ok: false, error: "Pick a store" }, { status: 400 });
  }
  if (!Number.isFinite(input.amount) || input.amount <= 0) {
    return NextResponse.json({ ok: false, error: "Enter an amount" }, { status: 400 });
  }
  if (!["mpesa", "cash", "bank", "offset"].includes(input.method)) {
    return NextResponse.json({ ok: false, error: "Pick a valid method" }, { status: 400 });
  }
  const [st] = await db.select().from(stores).where(eq(stores.id, input.storeId));
  if (!st) return NextResponse.json({ ok: false, error: "Store not found" }, { status: 404 });

  const result = await recordVendorPayment({
    storeId: input.storeId,
    amount: input.amount,
    method: input.method as FeeMethod,
    reference: input.reference,
    note: input.note,
    recordedBy: admin.id,
  });

  await auditAdminAction(admin, "vendorFeePayment", "store", input.storeId, {
    amount: input.amount,
    method: input.method,
    linesSettled: result.settledIds.length,
    unapplied: result.remaining,
  });
  return NextResponse.json({ ok: true, data: { settled: result.settledIds.length, unapplied: result.remaining } });
}

export async function handleVendorFeeAdjust(admin: AdminUser, body: Record<string, unknown>) {
  const input = {
    storeId: getInt(body, "storeId"),
    id: getInt(body, "id"),
    op: getString(body, "op"),
    reason: optionalString(body, "reason", { maxLen: 300 }),
  };
  if (!["waive", "dispute", "reinstate"].includes(input.op)) {
    return NextResponse.json({ ok: false, error: "Unknown action" }, { status: 400 });
  }
  if (input.op !== "reinstate" && (!input.reason || input.reason.length < 3)) {
    return NextResponse.json({ ok: false, error: "Give a reason (min 3 characters)" }, { status: 400 });
  }
  const [line] = await db.select().from(vendorFeeLedger).where(eq(vendorFeeLedger.id, input.id));
  if (!line) return NextResponse.json({ ok: false, error: "Fee line not found" }, { status: 404 });
  if (line.storeId !== input.storeId) {
    return NextResponse.json({ ok: false, error: "That fee line is not for this store" }, { status: 400 });
  }

  const nextStatus =
    input.op === "waive" ? "waived" : input.op === "dispute" ? "disputed" : "accrued";
  await db
    .update(vendorFeeLedger)
    .set({ status: nextStatus, note: input.reason ?? line.note })
    .where(eq(vendorFeeLedger.id, input.id));

  await auditAdminAction(admin, `vendorFee${input.op}`, "store", input.storeId, {
    lineId: input.id,
    amount: line.platformFee,
    from: line.status,
    to: nextStatus,
    reason: input.reason,
  });
  return ok();
}

export async function handleVendorFeeLedger(_admin: AdminUser, body: Record<string, unknown>) {
  const input = { day: getString(body, "day", new Date().toISOString().slice(0, 10)) };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.day)) {
    return NextResponse.json({ ok: false, error: "Bad date" }, { status: 400 });
  }
  const rows = await dailyFeeLedger(input.day);
  return NextResponse.json({ ok: true, data: { day: input.day, rows } });
}

export async function handleStoreMonetization(admin: AdminUser, body: Record<string, unknown>) {
  const storeId = getInt(body, "storeId");
  if (!Number.isInteger(storeId) || storeId <= 0) {
    return NextResponse.json({ ok: false, error: "Store id required" }, { status: 400 });
  }
  const [st] = await db.select().from(stores).where(eq(stores.id, storeId));
  if (!st) return NextResponse.json({ ok: false, error: "Store not found" }, { status: 404 });

  const plans = ["markup", "commission", "subscription", "lead_fee", "free"] as const;
  const plan = getString(body, "plan", st.monetizationPlan ?? "markup") as MonetizationPlan;
  if (!plans.includes(plan)) {
    return NextResponse.json({ ok: false, error: "Pick a valid plan" }, { status: 400 });
  }
  const clampInt = (v: unknown, min: number, max: number, fb: number) => {
    const n = Math.round(Number(v));
    return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fb;
  };

  const fromRaw = getTrimmedString(body, "planActiveFrom");
  const untilRaw = getTrimmedString(body, "planActiveUntil");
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
