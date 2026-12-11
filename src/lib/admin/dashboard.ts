import { NextResponse } from "next/server";
import { and, asc, desc, eq, gt } from "drizzle-orm";
import { db } from "@/db";
import {
  adminAuditLog,
  banners,
  businessTypes,
  counties,
  codSettlements,
  consultations,
  deals,
  homepageSections,
  housing,
  housingPhotos,
  listings,
  marketplaceCategories,
  orders,
  payouts,
  products,
  riders,
  settings,
  storeCategories,
  stores,
  users,
  vendorFeeLedger,
  viewingRequests,
  zones,
} from "@/db/schema";
import { DEFAULT_SETTINGS, type SiteSettings } from "@/lib/settings";

export async function getAdminDashboard(req: Request): Promise<Response> {
  const { searchParams } = new URL(req.url);
  const page = Math.max(1, Number(searchParams.get("page") ?? 1));
  const pageSize = Math.min(100, Math.max(1, Number(searchParams.get("pageSize") ?? 50)));
  const dateFrom = searchParams.get("dateFrom") ?? undefined;
  const dateTo = searchParams.get("dateTo") ?? undefined;

  const now = new Date();

  const [
    storeRows,
    orderRows,
    listingRows,
    houseRows,
    bannerRows,
    sectionRows,
    typeRows,
    zoneRows,
    countyRows,
    dealRows,
    productRows,
    settingRows,
    riderRows,
    consultRows,
    userRows,
    viewingRows,
    photoRows,
    auditRows,
    codRows,
    settlementRows,
    payoutRows,
    marketplaceCategoryRows,
    categoryRows,
  ] = await Promise.all([
    db.select().from(stores).$dynamic(),
    db.select().from(orders).orderBy(desc(orders.createdAt)).$dynamic(),
    db.select().from(listings).orderBy(desc(listings.createdAt)).$dynamic(),
    db.select().from(housing).orderBy(desc(housing.createdAt)).$dynamic(),
    db.select().from(banners).orderBy(asc(banners.sortOrder)).$dynamic(),
    db.select().from(homepageSections).orderBy(asc(homepageSections.sortOrder)).$dynamic(),
    db.select().from(businessTypes).orderBy(asc(businessTypes.sortOrder), asc(businessTypes.name)).$dynamic(),
    db.select().from(zones).$dynamic(),
    db.select().from(counties).orderBy(asc(counties.name)).$dynamic(),
    db
      .select()
      .from(deals)
      .where(and(gt(deals.endsAt, now), eq(deals.isApproved, true)))
      .$dynamic(),
    db.select().from(products).$dynamic(),
    db.select().from(settings),
    db.select().from(riders).$dynamic(),
    db.select().from(consultations).orderBy(desc(consultations.createdAt)).$dynamic(),
    db.select().from(users).$dynamic(),
    db.select().from(viewingRequests).orderBy(desc(viewingRequests.createdAt)).$dynamic(),
    db
      .select()
      .from(housingPhotos)
      .orderBy(asc(housingPhotos.sortOrder), asc(housingPhotos.id))
      .$dynamic(),
    db.select().from(adminAuditLog).orderBy(desc(adminAuditLog.createdAt)).limit(500).$dynamic(),
    db.select().from(codSettlements).$dynamic(),
    db.select().from(vendorFeeLedger).$dynamic(),
    db.select().from(payouts).orderBy(desc(payouts.id)).$dynamic(),
    db
      .select()
      .from(marketplaceCategories)
      .orderBy(asc(marketplaceCategories.sortOrder), asc(marketplaceCategories.name))
      .$dynamic(),
    db.select().from(storeCategories).$dynamic(),
  ]);

  let filteredOrderRows = orderRows;
  if (dateFrom) {
    const from = new Date(dateFrom);
    from.setHours(0, 0, 0, 0);
    filteredOrderRows = filteredOrderRows.filter((o) => new Date(o.createdAt) >= from);
  }
  if (dateTo) {
    const to = new Date(dateTo);
    to.setHours(23, 59, 59, 999);
    filteredOrderRows = filteredOrderRows.filter((o) => new Date(o.createdAt) <= to);
  }

  const btName = new Map(typeRows.map((t) => [t.id, t.name]));
  const btFlow = new Map(typeRows.map((t) => [t.id, t.flowType]));
  const storeMap = new Map(storeRows.map((s) => [s.id, s]));
  const storeName = new Map(storeRows.map((s) => [s.id, s.name]));
  const prodName = new Map(productRows.map((p) => [p.id, p.name]));
  const categoryName = new Map(categoryRows.map((c) => [c.id, c.name]));
  const zoneNameMap = new Map(zoneRows.map((z) => [z.id, z.name]));
  const riderNameMap = new Map(riderRows.map((r) => [r.id, r.name]));
  const riderPhoneMap = new Map(riderRows.map((r) => [r.id, r.phone]));

  /* CSV export: return all (date-filtered) orders as a downloadable file */
  if (searchParams.get("export") === "csv") {
    const esc = (v: unknown) => {
      const s = String(v ?? "");
      return s.includes(",") || s.includes('"') || s.includes("\n") ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const headers = ["Order #", "Store", "Customer", "Phone", "Flow", "Status", "Zone", "Rider", "Total", "Payment Status", "Created At"];
    const rows = filteredOrderRows.map((o) => [
      o.orderNo,
      storeName.get(o.storeId) ?? "Store",
      o.customerName,
      o.customerPhone,
      o.flowType,
      o.status,
      o.zoneId,
      riderNameMap.get(o.riderId ?? 0) ?? "",
      o.total,
      o.paymentStatus,
      new Date(o.createdAt).toISOString(),
    ]);
    const csv = [headers, ...rows.map((r) => r.map(esc).join(","))].join("\n");
    return new Response(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="patakaribu-orders-${new Date().toISOString().slice(0, 10)}.csv"`,
      },
    });
  }

  const userNameMap = new Map(userRows.map((u) => [u.id, u.name]));
  const userPhoneMap = new Map(userRows.map((u) => [u.id, u.phone]));
  const houseMap = new Map(houseRows.map((h) => [h.id, h]));

  const typeCount = new Map<number, number>();
  for (const s of storeRows) typeCount.set(s.businessTypeId, (typeCount.get(s.businessTypeId) ?? 0) + 1);

  const sMap: Record<string, string> = {};
  for (const r of settingRows) sMap[r.key] = r.value;
  const s: SiteSettings = { ...DEFAULT_SETTINGS };
  s.siteName = sMap.site_name ?? s.siteName;
  s.tagline = sMap.tagline ?? s.tagline;
  s.whatsapp = sMap.whatsapp ?? s.whatsapp;
  s.primary = sMap.primary ?? s.primary;
  s.accent = sMap.accent ?? s.accent;
  s.radius = sMap.radius ?? s.radius;
  s.commission = sMap.commission ? Number(sMap.commission) : s.commission;
  s.mpesaTill = sMap.mpesa_till ?? s.mpesaTill;
  s.footerNote = sMap.footer_note ?? s.footerNote;

  const validOrders = filteredOrderRows.filter((o) => o.status !== "cancelled" && o.status !== "rejected");
  const deliveredOrders = filteredOrderRows.filter((o) => o.status === "delivered");
  const revenue = validOrders.reduce((a, o) => a + o.total, 0);

  const pendingStores = storeRows.filter((x) => !x.isVerified || x.status === "pending");
  const pendingHouses = houseRows.filter((x) => x.status === "pending");
  const pendingConsults = consultRows.filter((x) => x.status === "pending");
  const pendingViewings = viewingRows.filter((v) => v.status === "new");

  const activeOrdersCount = filteredOrderRows.filter((x) =>
    ["placed", "accepted", "preparing", "ready", "on_the_way"].includes(x.status)
  ).length;

  /* Phase 3: Kitchen SLA order calculations */
  const kitchenOrders = orderRows
    .filter((o) => o.flowType === "menu" && ["placed", "accepted", "preparing"].includes(o.status))
    .map((o) => {
      const store = storeMap.get(o.storeId);
      const prepMinutes = store?.prepMinutes ?? 20;
      const elapsedMinutes = Math.max(0, Math.floor((now.getTime() - new Date(o.createdAt).getTime()) / 60000));
      const isDelayed = elapsedMinutes > prepMinutes;
      const delayedMinutes = Math.max(0, elapsedMinutes - prepMinutes);
      return {
        id: o.id,
        orderNo: o.orderNo,
        storeId: o.storeId,
        storeName: store?.name ?? "Restaurant",
        storeIsOpen: store?.isOpen ?? true,
        customerName: o.customerName,
        customerPhone: o.customerPhone,
        items: o.items,
        total: o.total,
        status: o.status,
        prepMinutes,
        elapsedMinutes,
        isDelayed,
        delayedMinutes,
        createdAt: o.createdAt.toISOString(),
      };
    });

  const delayedKitchenCount = kitchenOrders.filter((k) => k.isDelayed).length;

  const orderCount = filteredOrderRows.length;
  const totalPages = Math.max(1, Math.ceil(orderCount / pageSize));
  const paginatedOrders = filteredOrderRows.slice((page - 1) * pageSize, page * pageSize);

  return NextResponse.json({
    ok: true,
    data: {
      stats: {
        stores: storeRows.length,
        pending: pendingStores.length + pendingHouses.length,
        pendingStores: pendingStores.length,
        pendingHouses: pendingHouses.length,
        pendingConsults: pendingConsults.length,
        pendingViewings: pendingViewings.length,
        delayedKitchenOrders: delayedKitchenCount,
        activeOrders: activeOrdersCount,
        orders: filteredOrderRows.length,
        revenue,
        listings: listingRows.length,
        houses: houseRows.length,
        riders: riderRows.filter((r) => r.isActive).length,
      },
      settings: {
        siteName: s.siteName,
        tagline: s.tagline,
        whatsapp: s.whatsapp,
        primary: s.primary,
        accent: s.accent,
        radius: s.radius,
        commission: s.commission,
        mpesaTill: s.mpesaTill,
        payOnDeliveryEnabled: s.payOnDeliveryEnabled,
        footerNote: s.footerNote,
      },
      auditLogs: auditRows.map((a) => ({
        at: a.createdAt.toISOString(),
        actor: a.actorName,
        action: a.action,
        target: a.targetType,
        targetId: a.targetId,
        meta: a.meta ?? {},
      })),
      banners: bannerRows.map((b) => ({
        id: b.id,
        title: b.title,
        subtitle: b.subtitle ?? "",
        ctaText: b.ctaText ?? "",
        ctaLink: b.ctaLink ?? "/",
        image: b.image,
        isActive: b.isActive,
        endsAt: b.endsAt?.toISOString() ?? "",
      })),
      sections: sectionRows.map((x) => ({ key: x.key, label: x.label, isEnabled: x.isEnabled, sortOrder: x.sortOrder })),

      /* Detailed stores list for verification & directory */
      stores: storeRows.map((x) => ({
        id: x.id,
        name: x.name,
        slug: x.slug,
        tagline: x.tagline ?? "",
        description: x.description ?? "",
        cover: x.cover ?? "",
        phone: x.phone ?? "",
        isVerified: x.isVerified,
        status: x.status,
        badge: x.badge ?? "",
        businessTypeId: x.businessTypeId,
        typeName: btName.get(x.businessTypeId) ?? "Store",
        flowType: btFlow.get(x.businessTypeId) ?? "shop",
        zoneId: x.zoneId,
        zoneName: zoneNameMap.get(x.zoneId) ?? "Zone",
        deliveryFee: x.deliveryFee,
        minOrder: x.minOrder,
        prepMinutes: x.prepMinutes,
        rating: x.rating,
        reviewCount: x.reviewCount,
        dealWeight: x.dealWeight ?? 100,
        isOpen: x.isOpen,
        ownerId: x.ownerId ?? null,
        ownerName: x.ownerId ? (userNameMap.get(x.ownerId) ?? "") : "",
        ownerPhone: x.ownerId ? (userPhoneMap.get(x.ownerId) ?? "") : "",
        createdAt: x.createdAt.toISOString(),
        monetization: {
          plan: x.monetizationPlan ?? "markup",
          markupPercent: x.markupPercent ?? 5,
          markupFloorKes: x.markupFloorKes ?? 5,
          markupCapKes: x.markupCapKes ?? 50,
          commissionPercent: x.commissionPercent ?? 3,
          subscriptionKes: x.subscriptionKes ?? 1500,
          subscriptionItemLimit: x.subscriptionItemLimit ?? 200,
          bookingFeeKes: x.bookingFeeKes ?? 80,
          planActiveFrom: x.planActiveFrom?.toISOString() ?? null,
          planActiveUntil: x.planActiveUntil?.toISOString() ?? null,
          planNotes: x.planNotes ?? "",
        },
      })),

      pendingStores: pendingStores.map((x) => ({
        id: x.id,
        name: x.name,
        tagline: x.tagline ?? "",
        phone: x.phone ?? "",
        typeName: btName.get(x.businessTypeId) ?? "Store",
        flowType: btFlow.get(x.businessTypeId) ?? "shop",
        createdAt: x.createdAt.toISOString(),
      })),
      pendingHouses: pendingHouses.map((x) => ({
        id: x.id,
        title: x.title,
        rent: x.rent,
        landlordName: x.landlordName,
        landlordPhone: x.landlordPhone,
        address: x.address,
        createdAt: x.createdAt.toISOString(),
      })),

      housing: houseRows.map((h) => ({
        id: h.id,
        title: h.title,
        description: h.description ?? "",
        image: h.image ?? "",
        photos: photoRows
          .filter((p) => p.housingId === h.id)
          .map((p) => ({ id: p.id, image: p.image, caption: p.caption ?? "" })),
        rent: h.rent,
        deposit: h.deposit,
        bedrooms: h.bedrooms,
        bathrooms: h.bathrooms,
        amenities: h.amenities ?? [],
        address: h.address,
        zoneId: h.zoneId,
        zoneName: zoneNameMap.get(h.zoneId) ?? "Zone",
        landlordName: h.landlordName,
        landlordPhone: h.landlordPhone,
        landlordUserId: h.landlordUserId ?? null,
        status: h.status,
        isActive: h.isActive,
        createdAt: h.createdAt.toISOString(),
      })),

      /* Phase 3: Housing viewing requests */
      viewingRequests: viewingRows.map((v) => {
        const h = houseMap.get(v.housingId);
        return {
          id: v.id,
          housingId: v.housingId,
          housingTitle: h?.title ?? "Rental Unit",
          landlordName: h?.landlordName ?? "Landlord",
          landlordPhone: h?.landlordPhone ?? "",
          address: h?.address ?? "",
          rent: h?.rent ?? 0,
          name: v.name,
          phone: v.phone,
          preferredDate: v.preferredDate ?? "",
          message: v.message ?? "",
          status: v.status,
          createdAt: v.createdAt.toISOString(),
        };
      }),

      /* Phase 3: Kitchen SLA orders */
      kitchenOrders,

      deals: dealRows.map((d) => ({
        id: d.id,
        productName: prodName.get(d.productId) ?? "Item",
        storeName: storeName.get(d.storeId) ?? "Store",
        price: d.price,
        stockLimit: d.stockLimit,
        sold: d.sold,
        isFeatured: d.isFeatured,
        endsAt: d.endsAt.toISOString(),
      })),

      orders: paginatedOrders.map((o) => ({
        id: o.id,
        orderNo: o.orderNo,
        zoneId: o.zoneId,
        zoneName: zoneNameMap.get(o.zoneId) ?? "Zone",
        storeId: o.storeId,
        storeName: storeName.get(o.storeId) ?? "Store",
        flowType: o.flowType,
        customerName: o.customerName,
        customerPhone: o.customerPhone,
        address: o.address ?? "",
        notes: o.notes ?? "",
        items: o.items ?? [],
        subtotal: o.subtotal,
        deliveryFee: o.deliveryFee,
        total: o.total,
        paymentMethod: o.paymentMethod,
        paymentStatus: o.paymentStatus,
        status: o.status,
        deliveryOtp: o.deliveryOtp,
        riderId: o.riderId ?? null,
        riderName: o.riderId ? (riderNameMap.get(o.riderId) ?? "Rider") : "",
        riderPhone: o.riderId ? (riderPhoneMap.get(o.riderId) ?? "") : "",
        statusLog: o.statusLog ?? [],
        createdAt: o.createdAt.toISOString(),
        updatedAt: o.updatedAt ? o.updatedAt.toISOString() : o.createdAt.toISOString(),
      })),
      pagination: {
        page,
        pageSize,
        total: orderCount,
        totalPages,
      },

      consultations: consultRows.map((c) => ({
        id: c.id,
        storeId: c.storeId,
        storeName: storeName.get(c.storeId) ?? "Pharmacy",
        ref: c.ref,
        kind: c.kind,
        customerName: c.customerName,
        customerPhone: c.customerPhone,
        symptoms: c.symptoms ?? "",
        prescriptionImage: c.prescriptionImage ?? "",
        status: c.status,
        pharmacistNote: c.pharmacistNote ?? "",
        items: c.items ?? [],
        orderId: c.orderId ?? null,
        createdAt: c.createdAt.toISOString(),
      })),

      products: productRows.map((p) => ({
        id: p.id,
        storeId: p.storeId,
        storeName: storeName.get(p.storeId) ?? "Store",
        name: p.name,
        category: p.categoryId ? (categoryName.get(p.categoryId) ?? "") : "",
        price: p.price,
        image: p.image ?? "",
        isActive: p.isActive,
        createdAt: p.createdAt.toISOString(),
      })),

      listings: listingRows.map((l) => {
        const seller = userRows.find((u) => u.id === l.sellerUserId);
        return {
          id: l.id,
          title: l.title,
          description: l.description ?? "",
          price: l.price,
          kind: l.kind,
          category: l.category,
          condition: l.condition,
          image: l.image ?? "",
          rateNote: l.rateNote ?? "",
          zoneId: l.zoneId,
          zoneName: zoneNameMap.get(l.zoneId) ?? "Zone",
          sellerName: l.sellerName,
          sellerPhone: l.sellerPhone,
          sellerUserId: l.sellerUserId ?? null,
          sellerNameFromAccount: seller ? seller.name : l.sellerName,
          sellerPhoneFromAccount: seller ? seller.phone : l.sellerPhone,
          isNegotiable: l.isNegotiable,
          isActive: l.isActive,
          isSold: l.isSold,
          boosted: l.boosted,
          boostExpiresAt: l.boostExpiresAt?.toISOString() ?? null,
          likeCount: l.likeCount,
          viewCount: l.viewCount,
          createdAt: l.createdAt.toISOString(),
        };
      }),

      riders: riderRows.map((r) => {
        const activeJobs = filteredOrderRows.filter(
          (o) => o.riderId === r.id && (o.status === "ready" || o.status === "on_the_way")
        ).length;
        const completedJobs = filteredOrderRows.filter((o) => o.riderId === r.id && o.status === "delivered").length;
        const codDelivered = orderRows
          .filter((o) => o.riderId === r.id && o.status === "delivered" && o.paymentMethod === "cod")
          .reduce((sum, o) => sum + o.total, 0);
        const settled = codRows
          .filter((c) => c.riderId === r.id)
          .reduce((sum, c) => sum + c.amount, 0);
        return {
          id: r.id,
          name: r.name,
          phone: r.phone,
          zoneId: r.zoneId,
          zoneName: zoneNameMap.get(r.zoneId) ?? "Zone",
          isActive: r.isActive,
          jobsCount: r.jobsCount,
          activeJobs,
          completedJobs,
          codCollected: codDelivered,
          codSettled: settled,
          codDue: Math.max(0, codDelivered - settled),
          userId: (r as any).userId ?? null,
        };
      }),

      finance: {
        commissionRate: s.commission,
        gmv: deliveredOrders.reduce((a, o) => a + o.total, 0),
        deliveryFees: deliveredOrders.reduce((a, o) => a + o.deliveryFee, 0),
        platformCommission: Math.round(
          deliveredOrders.reduce((a, o) => a + o.subtotal, 0) * (s.commission / 100)
        ),
        vendorNet: Math.round(
          deliveredOrders.reduce((a, o) => a + o.subtotal, 0) * (1 - s.commission / 100)
        ),
        mpesaTotal: deliveredOrders.filter((o) => o.paymentMethod === "mpesa").reduce((a, o) => a + o.total, 0),
        codTotal: deliveredOrders.filter((o) => o.paymentMethod === "cod").reduce((a, o) => a + o.total, 0),
        storeLedger: storeRows.map((sRow) => {
          const sOrders = deliveredOrders.filter((o) => o.storeId === sRow.id);
          const gross = sOrders.reduce((a, o) => a + o.subtotal, 0);
          const comm = Math.round(gross * (s.commission / 100));
          const storeFees = settlementRows.filter((x) => x.storeId === sRow.id);
          const feesOutstanding = storeFees
            .filter((x) => x.status === "accrued" || x.status === "disputed")
            .reduce((a, x) => a + x.platformFee, 0);
          /* Delivered revenue with no fee line is a legacy gap and must not be
             shown as "settled". */
          const nothingRecorded = gross > 0 && storeFees.length === 0;
          const payoutStatus =
            feesOutstanding > 0 || nothingRecorded ? "pending" : "settled";
          return {
            storeId: sRow.id,
            storeName: sRow.name,
            flowType: btFlow.get(sRow.businessTypeId) ?? "shop",
            orderCount: sOrders.length,
            grossSales: gross,
            commission: comm,
            netPayout: gross - comm,
            payoutStatus,
          };
        }),
      },

      types: typeRows.map((t) => ({
        id: t.id,
        name: t.name,
        slug: t.slug,
        icon: t.icon,
        group: t.group,
        flowType: t.flowType,
        blurb: t.blurb ?? "",
        sortOrder: t.sortOrder,
        isActive: t.isActive,
        count: typeCount.get(t.id) ?? 0,
        starters: t.starterCategories,
      })),
      zones: zoneRows.map((z) => ({
        id: z.id,
        name: z.name,
        slug: z.slug,
        countyId: z.countyId,
        countyName: countyRows.find((c) => c.id === z.countyId)?.name ?? "Unknown",
        isActive: z.isActive,
        storeCount: storeRows.filter((x) => x.zoneId === z.id).length,
      })),
      counties: countyRows.map((c) => ({ id: c.id, name: c.name, code: c.code })),
      marketplaceCategories: marketplaceCategoryRows.map((c) => ({
        id: c.id,
        parentId: c.parentId,
        kind: c.kind,
        name: c.name,
        slug: c.slug,
        description: c.description ?? "",
        icon: c.icon ?? "",
        sortOrder: c.sortOrder,
        isActive: c.isActive,
        attributes: c.attributes ?? [],
      })),
    },
  });
}
