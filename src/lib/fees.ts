import "server-only";
import { db } from "@/db";
import { orders, stores, vendorFeeLedger, vendorFeePayments } from "@/db/schema";
import { and, asc, desc, eq, gte, lte, sql } from "drizzle-orm";
import { feeTermsFor } from "@/lib/pricing";

/** The row shape the accrual needs. */
export type FeeOrder = typeof orders.$inferSelect;

/* ==========================================================================
   The platform fee ledger.

   The model: the customer's money goes straight to the vendor, the platform's
   cut is calculated on every order (and frozen onto the order at checkout),
   and the vendor owes that cut to the platform under a signed agreement.

   So the ledger is the evidence:
     - one row per order, with the plan and rate that produced the figure
     - the day it accrued, so there is a daily number per vendor
     - what has been settled, waived or disputed

   Every figure the admin console shows and every figure a vendor is shown
   comes from here. Nothing is recalculated from the order at read time, so
   the number cannot drift.
   ========================================================================== */

export type FeeStatus = "accrued" | "settled" | "waived" | "disputed";

/** Days a vendor has to pay a fee before it counts as arrears. */
export const FEE_DUE_DAYS = 7;

export interface FeeTerms {
  plan?: string | null;
  markupPercent?: number | null;
  commissionPercent?: number | null;
}

export { feeTermsFor };

/**
 * Accrue the platform's fee for an order, once.
 *
 * Idempotent: the unique index on (order_id) for order fees means a second
 * call for the same order is a no-op rather than a second charge.
 */
export async function accrueOrderFee(order: FeeOrder): Promise<void> {
  if (!order.platformFee || order.platformFee <= 0) return;

  const [store] = await db.select().from(stores).where(eq(stores.id, order.storeId));
  if (!store) return;

  const { plan, rate } = feeTermsFor(store);

  await db
    .insert(vendorFeeLedger)
    .values({
      orderId: order.id,
      storeId: order.storeId,
      platformFee: order.platformFee,
      kind: "order_fee",
      plan,
      rate: String(rate),
      orderTotal: order.total,
      baseAmount: order.total - order.platformFee,
      status: "accrued",
      accruedOn: new Date().toISOString().slice(0, 10),
      dueAt: new Date(Date.now() + FEE_DUE_DAYS * 24 * 60 * 60 * 1000),
    })
    .onConflictDoNothing();
}

export interface VendorBalance {
  storeId: number;
  /** fees earned and not yet settled */
  accrued: number;
  /** fees settled */
  settled: number;
  /** fees written off by an admin */
  waived: number;
  /** fees a vendor has disputed */
  disputed: number;
  /** money the vendor has paid back */
  paid: number;
  /** what the vendor still owes (accrued + disputed − paid) */
  balance: number;
  /** part of the balance that is past its due date */
  overdue: number;
  /** how many days the oldest unpaid fee has been waiting */
  oldestDays: number;
  orders: number;
}

/** Everything the platform is owed by one vendor. */
export async function vendorFeeBalance(storeId: number, asOf = new Date()): Promise<VendorBalance> {
  const rows = await db
    .select({
      status: vendorFeeLedger.status,
      amount: vendorFeeLedger.platformFee,
      dueAt: vendorFeeLedger.dueAt,
      accruedOn: vendorFeeLedger.accruedOn,
    })
    .from(vendorFeeLedger)
    .where(eq(vendorFeeLedger.storeId, storeId));

  const paidRows = await db
    .select({ amount: vendorFeePayments.amount })
    .from(vendorFeePayments)
    .where(eq(vendorFeePayments.storeId, storeId));

  let accrued = 0;
  let settled = 0;
  let waived = 0;
  let disputed = 0;
  let overdue = 0;
  let oldestDays = 0;
  let orders = 0;

  for (const r of rows) {
    if (r.status === "accrued") {
      accrued += r.amount;
      orders += 1;
      const due = r.dueAt ? new Date(r.dueAt).getTime() : new Date(r.accruedOn).getTime();
      const days = Math.floor((asOf.getTime() - due) / (24 * 60 * 60 * 1000));
      if (days > 0) overdue += r.amount;
      if (days > oldestDays) oldestDays = days;
    } else if (r.status === "settled") settled += r.amount;
    else if (r.status === "waived") waived += r.amount;
    else if (r.status === "disputed") disputed += r.amount;
  }

  const paid = paidRows.reduce((sum, p) => sum + p.amount, 0);

  return {
    storeId,
    accrued,
    settled,
    waived,
    disputed,
    paid,
    balance: accrued + disputed - paid,
    overdue,
    oldestDays,
    orders,
  };
}

export interface DailyFeeRow {
  storeId: number;
  storeName: string;
  slug: string;
  ownerPhone: string | null;
  legalName: string | null;
  plan: string | null;
  orders: number;
  gross: number;
  fees: number;
  paid: number;
  balance: number;
  overdue: number;
  agreement: "signed" | "missing" | "draft";
}

/** The daily ledger: what every vendor earned for the platform that day, and
    what they still owe. This is the number the owner asked for. */
export async function dailyFeeLedger(day: string): Promise<DailyFeeRow[]> {
  const rows = await db
    .select({
      storeId: vendorFeeLedger.storeId,
      storeName: stores.name,
      slug: stores.slug,
      ownerPhone: stores.phone,
      legalName: stores.legalName,
      plan: stores.monetizationPlan,
      orders: sql<number>`count(*)::int`,
      gross: sql<number>`coalesce(sum(${vendorFeeLedger.orderTotal}), 0)::int`,
      fees: sql<number>`coalesce(sum(${vendorFeeLedger.platformFee}), 0)::int`,
    })
    .from(vendorFeeLedger)
    .innerJoin(stores, eq(vendorFeeLedger.storeId, stores.id))
    .where(eq(vendorFeeLedger.accruedOn, day))
    .groupBy(
      vendorFeeLedger.storeId,
      stores.name,
      stores.slug,
      stores.phone,
      stores.legalName,
      stores.monetizationPlan
    )
    .orderBy(desc(sql`sum(${vendorFeeLedger.platformFee})`));

  const withBalances = [];
  for (const row of rows) {
    const balance = await vendorFeeBalance(row.storeId);
    withBalances.push({
      storeId: row.storeId,
      storeName: row.storeName,
      slug: row.slug,
      ownerPhone: row.ownerPhone,
      legalName: row.legalName,
      plan: row.plan,
      orders: row.orders,
      gross: row.gross,
      fees: row.fees,
      paid: balance.paid,
      balance: balance.balance,
      overdue: balance.overdue,
      agreement: "missing" as const,
    });
  }

  return withBalances;
}

/** A vendor's own statement: every fee line, newest first. */
export async function vendorStatement(storeId: number, limit = 100) {
  const rows = await db
    .select()
    .from(vendorFeeLedger)
    .where(eq(vendorFeeLedger.storeId, storeId))
    .orderBy(desc(vendorFeeLedger.accruedOn), desc(vendorFeeLedger.id))
    .limit(limit);

  const payments = await db
    .select()
    .from(vendorFeePayments)
    .where(eq(vendorFeePayments.storeId, storeId))
    .orderBy(desc(vendorFeePayments.receivedAt))
    .limit(limit);

  return { lines: rows, payments };
}

/**
 * Record money a vendor paid back, and settle the oldest fees against it.
 *
 * Money is applied oldest-first: the arrears a vendor is being chased for
 * are the ones that close, and the ledger shows it.
 */
export async function recordVendorPayment(params: {
  storeId: number;
  amount: number;
  method: "mpesa" | "cash" | "bank" | "offset";
  reference?: string | null;
  note?: string | null;
  recordedBy: number;
}) {
  const [payment] = await db
    .insert(vendorFeePayments)
    .values({
      storeId: params.storeId,
      amount: params.amount,
      method: params.method,
      reference: params.reference ?? null,
      note: params.note ?? null,
      recordedBy: params.recordedBy,
    })
    .returning();

  let remaining = params.amount;
  const settledIds: number[] = [];

  const open = await db
    .select()
    .from(vendorFeeLedger)
    .where(
      and(
        eq(vendorFeeLedger.storeId, params.storeId),
        sql`${vendorFeeLedger.status} in ('accrued','disputed')`,
        sql`${vendorFeeLedger.platformFee} > 0`
      )
    )
    .orderBy(asc(vendorFeeLedger.accruedOn), asc(vendorFeeLedger.id));

  for (const line of open) {
    if (remaining <= 0) break;
    const amount = Math.min(remaining, line.platformFee);
    remaining -= amount;
    settledIds.push(line.id);
    await db
      .update(vendorFeeLedger)
      .set({
        status: "settled",
        paidAt: new Date(),
        reference: params.reference ?? line.reference,
      })
      .where(eq(vendorFeeLedger.id, line.id));
  }

  return { payment, settledIds, remaining };
}

/** Fees for a window of days — the "what did each vendor earn me" report. */
export async function feesBetween(from: string, to: string) {
  return db
    .select({
      storeId: vendorFeeLedger.storeId,
      storeName: stores.name,
      orders: sql<number>`count(*)::int`,
      gross: sql<number>`coalesce(sum(${vendorFeeLedger.orderTotal}), 0)::int`,
      fees: sql<number>`coalesce(sum(${vendorFeeLedger.platformFee}), 0)::int`,
    })
    .from(vendorFeeLedger)
    .innerJoin(stores, eq(vendorFeeLedger.storeId, stores.id))
    .where(and(gte(vendorFeeLedger.accruedOn, from), lte(vendorFeeLedger.accruedOn, to)))
    .groupBy(vendorFeeLedger.storeId, stores.name)
    .orderBy(desc(sql`sum(${vendorFeeLedger.platformFee})`));
}
