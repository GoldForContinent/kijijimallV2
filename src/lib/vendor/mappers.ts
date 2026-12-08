import type {
  consultations,
  deals,
  orders,
  products,
  riders,
  storeCategories,
  stores,
  vendorFeeLedger,
} from "@/db/schema";

type StoreRow = typeof stores.$inferSelect;
type OrderRow = typeof orders.$inferSelect;
type ProductRow = typeof products.$inferSelect;
type DealRow = typeof deals.$inferSelect;
type RiderRow = typeof riders.$inferSelect;
type CategoryRow = typeof storeCategories.$inferSelect;
type ConsultationRow = typeof consultations.$inferSelect;
type SettlementRow = typeof vendorFeeLedger.$inferSelect;

export function mapVendorStore(store: StoreRow, opts: {
  zoneName: string;
  flowType: string;
  businessTypeName: string;
}) {
  return {
    id: store.id,
    name: store.name,
    slug: store.slug,
    flowType: opts.flowType,
    businessTypeId: store.businessTypeId,
    zoneId: store.zoneId,
    zoneName: opts.zoneName,
    tagline: store.tagline ?? "",
    phone: store.phone ?? "",
    cover: store.cover ?? "",
    rating: store.rating,
    reviewCount: store.reviewCount,
    deliveryFee: store.deliveryFee,
    minOrder: store.minOrder,
    prepMinutes: store.prepMinutes,
    isOpen: store.isOpen,
    mpesaTill: store.mpesaTill ?? "",
    paymentProvider: store.paymentProvider ?? "till",
    paybillNumber: store.paybillNumber ?? "",
    paymentAccountNumber: store.paymentAccountNumber ?? "",
    paymentBankName: store.paymentBankName ?? "",
    paymentAccountName: store.paymentAccountName ?? "",
    paymentInstructions: store.paymentInstructions ?? "",
    legalName: store.legalName ?? "",
    registrationNumber: store.registrationNumber ?? "",
    feePhone: store.feePhone ?? "",
    isVerified: store.isVerified,
    businessTypeName: opts.businessTypeName,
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
  };
}

export function mapVendorOrders(orderRows: OrderRow[]) {
  return orderRows.map((o) => ({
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
    paymentReference: o.paymentReference ?? "",
    deliveryOtp: o.deliveryOtp,
    riderId: o.riderId,
    createdAt: o.createdAt.toISOString(),
    statusLog: o.statusLog,
  }));
}

export function mapVendorProducts(productRows: ProductRow[], catName: Map<number, string>) {
  return productRows.map((p) => ({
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
  }));
}

export function mapVendorDeals(dealRows: DealRow[], prodName: Map<number, string>) {
  return dealRows.map((d) => ({
    id: d.id,
    productId: d.productId,
    productName: prodName.get(d.productId) ?? "Item",
    price: d.price,
    stockLimit: d.stockLimit,
    sold: d.sold,
    endsAt: d.endsAt.toISOString(),
  }));
}

export function mapVendorConsultations(consultRows: ConsultationRow[]) {
  return consultRows.map((c) => ({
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
  }));
}

export function mapVendorFees(settlementRows: SettlementRow[]) {
  return settlementRows.map((s) => ({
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
  }));
}

export function mapVendorCategories(categories: CategoryRow[]) {
  return categories.map((c) => ({ id: c.id, name: c.name, parentId: c.parentId ?? null }));
}

export function mapVendorRiders(riderRows: RiderRow[]) {
  return riderRows.map((r) => ({ id: r.id, name: r.name, phone: r.phone }));
}

export function mapVendorAgreement(s: {
  required: boolean;
  accepted: boolean;
  acceptedAt?: Date | string | null;
  acceptedVersion?: string | null;
  version?: { title?: string | null } | null;
}) {
  return {
    required: s.required,
    accepted: s.accepted,
    acceptedAt: s.acceptedAt ? new Date(s.acceptedAt).toISOString() : null,
    acceptedVersion: s.acceptedVersion ?? null,
    title: s.version?.title ?? null,
  };
}
