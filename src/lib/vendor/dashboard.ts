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
import {
  mapVendorAgreement,
  mapVendorCategories,
  mapVendorConsultations,
  mapVendorDeals,
  mapVendorFees,
  mapVendorOrders,
  mapVendorProducts,
  mapVendorRiders,
  mapVendorStore,
} from "@/lib/vendor/mappers";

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

  const agreementStatus = await vendorAgreementStatus(store.id);

  return NextResponse.json({
    ok: true,
    data: {
      store: mapVendorStore(store, {
        zoneName: zone?.name ?? "",
        flowType: bt?.flowType ?? "shop",
        businessTypeName: bt?.name ?? "Store",
      }),
      orders: mapVendorOrders(orderRows),
      categories: mapVendorCategories(categories),
      products: mapVendorProducts(productRows, catName),
      deals: mapVendorDeals(dealRows, prodName),
      riders: mapVendorRiders(riderRows),
      fees: mapVendorFees(settlementRows),
      feeBalance: await vendorFeeBalance(store.id),
      agreement: mapVendorAgreement(agreementStatus),
      deliveryWindows,
      consultations: mapVendorConsultations(consultRows),
      today: {
        orders: todayRows.length,
        revenue: todayRows.reduce((a, o) => a + o.total, 0),
        pending: orderRows.filter((o) => o.status === "placed").length,
        unitsSold: unitsToday,
      },
    },
  });
}
