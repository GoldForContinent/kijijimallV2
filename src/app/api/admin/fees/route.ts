import { NextResponse } from "next/server";
import { db } from "@/db";
import { agreementVersions, stores, vendorAgreements } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { getSessionUser } from "@/lib/session";
import { dailyFeeLedger, vendorStatement } from "@/lib/fees";

export const dynamic = "force-dynamic";

/* ==========================================================================
   Vendor fees and agreements.

   The daily ledger the owner asked for: what each vendor earned the platform
   that day, what they still owe, and whether they have signed the agreement
   that makes the debt enforceable.
   ========================================================================== */

async function requireAdmin() {
  const user = await getSessionUser();
  if (!user || user.role !== "admin") return null;
  return user;
}

export async function GET(req: Request) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ ok: false, error: "Admins only" }, { status: 403 });

  const { searchParams } = new URL(req.url);
  const storeId = Number(searchParams.get("storeId") ?? 0);
  const day = searchParams.get("day") ?? new Date().toISOString().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) {
    return NextResponse.json({ ok: false, error: "Bad date" }, { status: 400 });
  }

  /* ---------- one vendor: the full statement ---------- */
  if (storeId > 0) {
    const [store] = await db.select().from(stores).where(eq(stores.id, storeId));
    if (!store) return NextResponse.json({ ok: false, error: "Store not found" }, { status: 404 });

    const statement = await vendorStatement(storeId);
    const [agreement] = await db
      .select({
        id: vendorAgreements.id,
        acceptedAt: vendorAgreements.acceptedAt,
        method: vendorAgreements.method,
        documentHash: vendorAgreements.documentHash,
        version: agreementVersions.version,
        title: agreementVersions.title,
      })
      .from(vendorAgreements)
      .innerJoin(agreementVersions, eq(vendorAgreements.versionId, agreementVersions.id))
      .where(eq(vendorAgreements.storeId, storeId))
      .orderBy(desc(vendorAgreements.acceptedAt))
      .limit(1);

    return NextResponse.json({
      ok: true,
      data: {
        store: {
          id: store.id,
          name: store.name,
          slug: store.slug,
          phone: store.phone,
          legalName: store.legalName,
          registrationNumber: store.registrationNumber,
          feePhone: store.feePhone,
          plan: store.monetizationPlan,
          markupPercent: store.markupPercent,
          commissionPercent: store.commissionPercent,
        },
        lines: statement.lines.map((l) => ({
          id: l.id,
          orderId: l.orderId,
          amount: l.platformFee,
          orderTotal: l.orderTotal,
          baseAmount: l.baseAmount,
          plan: l.plan,
          kind: l.kind,
          status: l.status,
          accruedOn: String(l.accruedOn).slice(0, 10),
          dueAt: l.dueAt?.toISOString() ?? null,
          paidAt: l.paidAt?.toISOString() ?? null,
          note: l.note,
        })),
        payments: statement.payments.map((p) => ({
          id: p.id,
          amount: p.amount,
          method: p.method,
          reference: p.reference,
          note: p.note,
          receivedAt: p.receivedAt.toISOString(),
        })),
        agreement: agreement ?? null,
      },
    });
  }

  /* ---------- the day, across every vendor ---------- */
  const rows = await dailyFeeLedger(day);

  const agreements = await db
    .select({
      storeId: vendorAgreements.storeId,
      version: agreementVersions.version,
      acceptedAt: vendorAgreements.acceptedAt,
      isDraft: agreementVersions.isDraft,
    })
    .from(vendorAgreements)
    .innerJoin(agreementVersions, eq(vendorAgreements.versionId, agreementVersions.id));

  const signedBy = new Map(agreements.map((a) => [a.storeId, a]));

  const versions = await db
    .select({
      id: agreementVersions.id,
      version: agreementVersions.version,
      title: agreementVersions.title,
      isDraft: agreementVersions.isDraft,
      effectiveFrom: agreementVersions.effectiveFrom,
    })
    .from(agreementVersions)
    .orderBy(desc(agreementVersions.effectiveFrom));

  const withAgreements = rows.map((r) => {
    const signed = signedBy.get(r.storeId);
    return {
      ...r,
      agreement: signed ? (signed.isDraft ? "draft" : "signed") : "missing",
      agreementVersion: signed?.version ?? null,
      agreementAcceptedAt: signed?.acceptedAt.toISOString() ?? null,
    };
  });

  const totals = withAgreements.reduce(
    (acc, r) => ({
      fees: acc.fees + r.fees,
      gross: acc.gross + r.gross,
      balance: acc.balance + r.balance,
      overdue: acc.overdue + r.overdue,
      orders: acc.orders + r.orders,
    }),
    { fees: 0, gross: 0, balance: 0, overdue: 0, orders: 0 }
  );

  return NextResponse.json({
    ok: true,
    data: { day, rows: withAgreements, totals, versions },
  });
}
