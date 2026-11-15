import { NextResponse } from "next/server";
import { and, asc, desc, eq, gt } from "drizzle-orm";
import { db } from "@/db";
import {
  businessTypes,
  consultations,
  deals,
  orders,
  products,
  riders,
  settings,
  storeCategories,
  stores,
  vendorFeeLedger,
  zones,
} from "@/db/schema";
import { vendorAgreementStatus } from "@/lib/agreement";
import { vendorFeeBalance } from "@/lib/fees";

const DEFAULT_WINDOWS = ["Morning (8-10am)", "Midday (12-2pm)", "Evening (5-7pm)"];

export async function getVendorDashboard(store: typeof stores.$inferSelect) {
  const [zone] = await db.select().from(zones).where(eq(zones.id, store.zoneId));
  const [bt] = await db.select().from(businessTypes).where(eq(businessTypes.id, store.businessTypeId));
  const consultRows =
    bt?.flowType === "pharmacy"
      ? await db
          .select()
          .from(consultations)
          .where(eq(consultations.storeId, store.id))
          .orderBy(desc(consultations.createdAt))
          .limit(40)
      : [];
  const [windowsRow] = await db
    .select()
    .from(settings)
    .where(eq(settings.key, `deliveryWindows:${store.id}`));
  let deliveryWindows: string[] = DEFAULT_WINDOWS;
  try {
    const parsed = JSON.parse(windowsRow?.value ?? "[]");
    if (Array.isArray(parsed) && parsed.length) deliveryWindows = parsed.map(String);
  } catch {
    /* keep the defaults */
  }
  const [categories, orderRows, productRows, dealRows, riderRows, settlementRows] = await Promise.all([
    db
      .select()
      .from(storeCategories)
      .where(eq(storeCategories.storeId, store.id))
      .orderBy(asc(storeCategories.sortOrder), asc(storeCategories.id)),
    db.select().from(orders).where(eq(orders.storeId, store.id)).orderBy(desc(orders.createdAt)).limit(30),
    db.select().from(products).where(and(eq(products.storeId, store.id), eq(products.isActive, true))),
    db
      .select()
      .from(deals)
      .where(and(eq(deals.storeId, store.id), gt(deals.endsAt, new Date())))
      .$dynamic(),
    db.select().from(riders).where(and(eq(riders.zoneId, store.zoneId), eq(riders.isActive, true))),
    db
      .select()
      .from(vendorFeeLedger)
      .where(eq(vendorFeeLedger.storeId, store.id))
      .orderBy(desc(vendorFeeLedger.accruedOn), desc(vendorFeeLedger.id))
      .limit(50),
  ]);

  const catName = new Map(categories.map((c) => [c.id, c.name]));
  const prodName = new Map(productRows.map((p) => [p.id, p.name]));
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const todayRows = orderRows.filter((o) => o.createdAt >= todayStart && o.status !== "cancelled" && o.status !== "rejected");
  const unitsToday = todayRows.reduce(
    (a, o) => a + o.items.reduce((b, i) => b + i.qty, 0),
    0,
  );

  return NextResponse.json({
    ok: true,
    data: {
      store: {
        id: store.id,
        name: store.name,
        slug: store.slug,
        flowType: bt?.flowType ?? "shop",
        businessTypeId: store.businessTypeId,
        zoneId: store.zoneId,
        zoneName: zone?.name ?? "",
        tagline: store.tagline ?? "",
        phone: store.phone ?? "",
        cover: store.cover ?? "",
        rating: store.rating,
        reviewCount: store.reviewCount,
        deliveryFee: store.deliveryFee,
        minOrder: store.minOrder,
        prepMinutes: store.prepMinutes,
        isOpen: store.isOpen,
        /* Payment & identity fields the vendor needs to review/keep right. */
        mpesaTill: store.mpesaTill ?? "",
        legalName: store.legalName ?? "",
        registrationNumber: store.registrationNumber ?? "",
        feePhone: store.feePhone ?? "",
        isVerified: store.isVerified,
        businessTypeName: bt?.name ?? "Store",
        monetization: {
          plan: store.monetizationPlan ?? "markup",
          markupPercent: store.markupPercent ?? 5,
          markupFloorKes: store.markupFloorKes ?? 5,
          markupCapKes: store.markupCapKes ?? 50,
          commissionPercent: store.commissionPercent ?? 3,
          subscriptionKes: store.subscriptionKes ?? 1500,
          subscriptionItemLimit: store.subscriptionItemLimit ?? 200,
          bookingFeeKes: store.bookingFeeKes ?? 80,
          planActiveFrom: store.planActiveFrom?.toISOString() ?? null,
          planActiveUntil: store.planActiveUntil?.toISOString() ?? null,
          planNotes: store.planNotes ?? "",
        },
      },
      orders: orderRows.map((o) => ({
        id: o.id,
        orderNo: o.orderNo,
        status: o.status,
        flowType: o.flowType,
        customerName: o.customerName,
        customerPhone: o.customerPhone,
        address: o.address ?? "",
        notes: o.notes ?? "",
        items: o.items.map((i) => ({ name: i.name, price: i.price, qty: i.qty, options: i.options })),
        total: o.total,
        paymentMethod: o.paymentMethod,
        paymentStatus: o.paymentStatus,
        deliveryOtp: o.deliveryOtp,
        riderId: o.riderId,
        createdAt: o.createdAt.toISOString(),
        statusLog: o.statusLog,
      })),
      categories: categories.map((c) => ({ id: c.id, name: c.name })),
      products: productRows.map((p) => ({
        id: p.id,
        name: p.name,
        description: p.description,
        price: p.price,
        basePrice: p.basePrice,
        platformFee: p.platformFee,
        stock: p.stock,
        categoryId: p.categoryId,
        categoryName: p.categoryId ? (catName.get(p.categoryId) ?? "") : "",
        image: p.image,
        options: p.options ?? [],
      })),
      deals: dealRows.map((d) => ({
        id: d.id,
        productId: d.productId,
        productName: prodName.get(d.productId) ?? "Item",
        price: d.price,
        stockLimit: d.stockLimit,
        sold: d.sold,
        endsAt: d.endsAt.toISOString(),
      })),
      riders: riderRows.map((r) => ({ id: r.id, name: r.name, phone: r.phone })),
      /* The platform's fee on their sales: what they owe us, what they have
         paid, and the balance in between. */
      fees: settlementRows.map((s) => ({
        id: s.id,
        orderId: s.orderId,
        platformFee: s.platformFee,
        orderTotal: s.orderTotal,
        baseAmount: s.baseAmount,
        plan: s.plan,
        kind: s.kind,
        status: s.status,
        dueAt: s.dueAt?.toISOString() ?? null,
        paidAt: s.paidAt?.toISOString() ?? null,
        accruedOn: String(s.accruedOn).slice(0, 10),
        createdAt: s.createdAt.toISOString(),
      })),
      feeBalance: await vendorFeeBalance(store.id),
      agreement: await (async () => {
        const s = await vendorAgreementStatus(store.id);
        return {
          required: s.required,
          accepted: s.accepted,
          acceptedAt: s.acceptedAt?.toISOString() ?? null,
          acceptedVersion: s.acceptedVersion,
          title: s.version?.title ?? null,
        };
      })(),
      deliveryWindows,
      consultations: consultRows.map((c) => ({
        id: c.id,
        ref: c.ref,
        kind: c.kind,
        customerName: c.customerName,
        customerPhone: c.customerPhone,
        symptoms: c.symptoms ?? "",
        hasImage: !!c.prescriptionImage,
        image: c.prescriptionImage,
        status: c.status,
        note: c.pharmacistNote ?? "",
        items: c.items,
        createdAt: c.createdAt.toISOString(),
      })),
      today: {
        orders: todayRows.length,
        revenue: todayRows.reduce((a, o) => a + o.total, 0),
        pending: orderRows.filter((o) => o.status === "placed").length,
        unitsSold: unitsToday,
      },
    },
  });
}
