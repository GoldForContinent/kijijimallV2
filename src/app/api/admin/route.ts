import { NextResponse } from "next/server";
import { db } from "@/db";
import {
  stores,
  orders,
  listings,
  housing,
  housingPhotos,
  banners,
  homepageSections,
  businessTypes,
  zones,
  deals,
  products,
  settings,
  riders,
  consultations,
  users,
  viewingRequests,
  adminAuditLog,
  codSettlements,
  payouts,
  vendorFeeLedger,
  storeReviews,
  productReviews,
  agreementVersions,
  type StatusEntry,
} from "@/db/schema";
import { and, asc, count, desc, eq, gt, inArray, sql } from "drizzle-orm";
import { getSessionUser } from "@/lib/session";
import { hashPassword, isPasswordStrong, normalisePhone } from "@/lib/auth";
import { isValidEmail, normaliseEmail } from "@/lib/identity";
import { recomputeAllStoreRatings, recomputeStoreRating } from "@/lib/reviews";
import { dailyFeeLedger, recordVendorPayment, vendorFeeBalance } from "@/lib/fees";
import { DEFAULT_SETTINGS, type SiteSettings } from "@/lib/settings";
import { slugify } from "@/lib/utils";
import { rejectCrossSite } from "@/lib/csrf";

export const dynamic = "force-dynamic";

async function requireAdmin() {
  const user = await getSessionUser();
  if (!user || user.role !== "admin") return null;
  return user;
}

/* ================= GET — dashboard data ================= */

export async function GET(req: Request) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ ok: false, error: "Admins only" }, { status: 403 });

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
  ] = await Promise.all([
    db.select().from(stores).$dynamic(),
    db.select().from(orders).orderBy(desc(orders.createdAt)).$dynamic(),
    db.select().from(listings).orderBy(desc(listings.createdAt)).$dynamic(),
    db.select().from(housing).orderBy(desc(housing.createdAt)).$dynamic(),
    db.select().from(banners).orderBy(asc(banners.sortOrder)).$dynamic(),
    db.select().from(homepageSections).orderBy(asc(homepageSections.sortOrder)).$dynamic(),
    db.select().from(businessTypes).$dynamic(),
    db.select().from(zones).$dynamic(),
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
        "Content-Disposition": `attachment; filename="kijiji-orders-${new Date().toISOString().slice(0, 10)}.csv"`,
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
        isOpen: x.isOpen,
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
        status: h.status,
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
        flowType: t.flowType,
        isActive: t.isActive,
        count: typeCount.get(t.id) ?? 0,
        starters: t.starterCategories,
      })),
      zones: zoneRows.map((z) => ({
        id: z.id,
        name: z.name,
        slug: z.slug,
        isActive: z.isActive,
        storeCount: storeRows.filter((x) => x.zoneId === z.id).length,
      })),
    },
  });
}

/* ================= POST — actions ================= */

async function upsertSetting(key: string, value: string) {
  const rows = await db.select().from(settings).where(eq(settings.key, key));
  if (rows[0]) {
    await db.update(settings).set({ value }).where(eq(settings.key, key));
  } else {
    await db.insert(settings).values({ key, value });
  }
}

async function auditLog(
  actor: { id: number; name: string },
  action: string,
  targetType: string,
  targetId: number | null,
  meta: Record<string, unknown> = {}
) {
  try {
    await db.insert(adminAuditLog).values({
      actorId: actor.id,
      actorName: actor.name,
      action,
      targetType,
      targetId: Number.isInteger(targetId) ? targetId : null,
      meta,
    });
  } catch (e) {
    /* Never fail the mutation because the audit write failed; surface it in
       the logs instead. */
    console.warn("[audit] failed:", (e as Error).message);
  }
}

export async function POST(req: Request) {
  const csrf = rejectCrossSite(req);
  if (csrf) return csrf;
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ ok: false, error: "Admins only" }, { status: 403 });

  let body: Record<string, unknown> = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Bad request" }, { status: 400 });
  }
  const action = String(body.action ?? "");
  const ok = () => NextResponse.json({ ok: true });

  switch (action) {
    /* ---------- settings & brand ---------- */
    case "saveSettings": {
      if (typeof body.siteName === "string" && body.siteName.trim()) await upsertSetting("site_name", body.siteName.trim());
      if (typeof body.tagline === "string") await upsertSetting("tagline", body.tagline);
      if (typeof body.whatsapp === "string") await upsertSetting("whatsapp", body.whatsapp);
      if (typeof body.mpesaTill === "string") await upsertSetting("mpesa_till", body.mpesaTill);
      if (typeof body.footerNote === "string") await upsertSetting("footer_note", body.footerNote);
      if (typeof body.commission === "number") await upsertSetting("commission", String(body.commission));
      if (/^#[0-9a-fA-F]{6}$/.test(String(body.primary ?? ""))) await upsertSetting("primary", String(body.primary));
      if (/^#[0-9a-fA-F]{6}$/.test(String(body.accent ?? ""))) await upsertSetting("accent", String(body.accent));
      if (typeof body.radius === "string" && /\d/.test(String(body.radius))) await upsertSetting("radius", String(body.radius));
      await auditLog(admin, "saveSettings", "settings", null, {
        fields: Object.keys(body).filter((k) => k !== "action"),
      });
      return ok();
    }

    /* ---------- banners & sections ---------- */
    case "bannerAdd": {
      const title = String(body.title ?? "").trim();
      if (title.length < 2) return NextResponse.json({ ok: false, error: "Banner needs a title" }, { status: 400 });
      const [zone] = await db.select().from(zones).where(eq(zones.isActive, true)).limit(1);
      await db.insert(banners).values({
        title,
        subtitle: String(body.subtitle ?? ""),
        image: String(body.image ?? ""),
        ctaText: String(body.ctaText ?? ""),
        ctaLink: String(body.ctaLink ?? "/"),
        zoneId: zone?.id ?? null,
        startsAt: new Date(),
        endsAt: new Date(Date.now() + 7 * 24 * 3600_000),
        sortOrder: 99,
        isActive: true,
      });
      await auditLog(admin, "bannerAdd", "banner", null, { title });
      return ok();
    }
    case "bannerToggle": {
      const [b] = await db.select().from(banners).where(eq(banners.id, Number(body.id)));
      if (!b) return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });
      await db.update(banners).set({ isActive: !b.isActive }).where(eq(banners.id, b.id));
      await auditLog(admin, "bannerToggle", "banner", b.id, { isActive: !b.isActive });
      return ok();
    }
    case "bannerDelete":
      await db.delete(banners).where(eq(banners.id, Number(body.id)));
      await auditLog(admin, "bannerDelete", "banner", Number(body.id));
      return ok();

    case "sectionToggle": {
      const [s] = await db.select().from(homepageSections).where(eq(homepageSections.key, String(body.key)));
      if (!s) return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });
      await db.update(homepageSections).set({ isEnabled: !s.isEnabled }).where(eq(homepageSections.id, s.id));
      await auditLog(admin, "sectionToggle", "homepage_section", s.id, { key: s.key, isEnabled: !s.isEnabled });
      return ok();
    }
    case "sectionMove": {
      const dir = Number(body.dir) === -1 ? -1 : 1;
      const all = await db.select().from(homepageSections).orderBy(asc(homepageSections.sortOrder));
      const idx = all.findIndex((s) => s.key === String(body.key));
      const jdx = idx + dir;
      if (idx < 0 || jdx < 0 || jdx >= all.length) return NextResponse.json({ ok: false, error: "Can't move" }, { status: 400 });
      const a = all[idx];
      const b = all[jdx];
      await db.update(homepageSections).set({ sortOrder: b.sortOrder }).where(eq(homepageSections.id, a.id));
      await db.update(homepageSections).set({ sortOrder: a.sortOrder }).where(eq(homepageSections.id, b.id));
      await auditLog(admin, "sectionMove", "homepage_section", a.id, { key: a.key, dir });
      return ok();
    }

    /* ---------- account status: suspend / ban / restore ---------- */
    case "userStatus": {
      const userId = Number(body.id);
      const next = String(body.status ?? "");
      if (!["active", "suspended", "banned"].includes(next)) {
        return NextResponse.json({ ok: false, error: "Pick a valid status" }, { status: 400 });
      }
      const [target] = await db.select().from(users).where(eq(users.id, userId));
      if (!target) return NextResponse.json({ ok: false, error: "Account not found" }, { status: 404 });
      if (target.id === admin.id) {
        return NextResponse.json({ ok: false, error: "You can't change your own status" }, { status: 400 });
      }
      if (target.role === "admin" && next !== "active") {
        const [otherAdmins] = await db
          .select({ n: count() })
          .from(users)
          .where(and(eq(users.role, "admin"), eq(users.status, "active"), sql`${users.id} <> ${userId}`));
        if (Number(otherAdmins?.n ?? 0) === 0) {
          return NextResponse.json(
            { ok: false, error: "This is the last active admin — promote another admin first" },
            { status: 400 }
          );
        }
      }
      const reason = typeof body.reason === "string" ? body.reason.trim().slice(0, 300) : null;
      /* An optional end date: a suspension that lifts itself. */
      const days = Number(body.days ?? 0);
      const suspendedUntil =
        next === "suspended" && Number.isFinite(days) && days > 0
          ? new Date(Date.now() + days * 24 * 60 * 60 * 1000)
          : null;
      await db
        .update(users)
        .set({
          status: next as "active" | "suspended" | "banned",
          statusReason: reason,
          statusChangedAt: new Date(),
          suspendedUntil,
          /* Locking an account signs it out of every device immediately. */
          sessionVersion: next === "active" ? target.sessionVersion : target.sessionVersion + 1,
        })
        .where(eq(users.id, userId));
      await auditLog(admin, "userStatus", "user", userId, {
        status: next,
        reason,
        from: target.status,
        until: suspendedUntil ? suspendedUntil.toISOString() : null,
      });
      return ok();
    }

    /* ---------- edit an account (name, contact, username) ---------- */
    case "userEdit": {
      const userId = Number(body.id);
      const [target] = await db.select().from(users).where(eq(users.id, userId));
      if (!target) return NextResponse.json({ ok: false, error: "Account not found" }, { status: 404 });

      const patch: Partial<typeof users.$inferInsert> = {};

      if (typeof body.name === "string" && body.name.trim()) {
        const name = body.name.trim();
        if (name.length < 2) {
          return NextResponse.json({ ok: false, error: "Name is too short" }, { status: 400 });
        }
        patch.name = name;
      }

      if (typeof body.email === "string" && body.email.trim()) {
        const email = normaliseEmail(body.email);
        if (!isValidEmail(email)) {
          return NextResponse.json({ ok: false, error: "That email doesn't look right" }, { status: 400 });
        }
        const [taken] = await db
          .select({ id: users.id })
          .from(users)
          .where(and(eq(users.email, email), sql`${users.id} <> ${userId}`));
        if (taken) {
          return NextResponse.json({ ok: false, error: "That email is on another account" }, { status: 409 });
        }
        patch.email = email;
      }

      if (typeof body.phone === "string" && body.phone.trim()) {
        const phone = normalisePhone(body.phone);
        if (phone.length < 10) {
          return NextResponse.json({ ok: false, error: "That phone number doesn't look right" }, { status: 400 });
        }
        /* Same key the unique index uses: 0722… and +254722… are one person. */
        const [taken] = await db
          .select({ id: users.id })
          .from(users)
          .where(
            and(
              sql`right(regexp_replace(${users.phone}, '\\D', '', 'g'), 9) = right(regexp_replace(${phone}, '\\D', '', 'g'), 9)`,
              sql`${users.id} <> ${userId}`
            )
          );
        if (taken) {
          return NextResponse.json(
            { ok: false, error: "That phone number is on another account" },
            { status: 409 }
          );
        }
        patch.phone = phone;
      }

      if (typeof body.username === "string" && body.username.trim()) {
        const username = body.username.trim().toLowerCase();
        if (!/^[a-z0-9_]{3,30}$/.test(username)) {
          return NextResponse.json(
            { ok: false, error: "Username needs 3–30 characters (letters, numbers, underscore)" },
            { status: 400 }
          );
        }
        const [taken] = await db
          .select({ id: users.id })
          .from(users)
          .where(and(eq(users.username, username), sql`${users.id} <> ${userId}`));
        if (taken) {
          return NextResponse.json({ ok: false, error: "That username is taken" }, { status: 409 });
        }
        patch.username = username;
      }

      if (Object.keys(patch).length === 0) {
        return NextResponse.json({ ok: false, error: "Nothing to change" }, { status: 400 });
      }

      await db.update(users).set(patch).where(eq(users.id, userId));
      await auditLog(admin, "userEdit", "user", userId, {
        fields: Object.keys(patch),
        before: {
          name: target.name,
          email: target.email,
          phone: target.phone,
          username: target.username,
        },
      });
      return ok();
    }

    /* ---------- change a role ---------- */
    case "userRole": {
      const userId = Number(body.id);
      const role = String(body.role ?? "");
      if (!["customer", "vendor", "rider", "admin", "landlord"].includes(role)) {
        return NextResponse.json({ ok: false, error: "Pick a valid role" }, { status: 400 });
      }
      const [target] = await db.select().from(users).where(eq(users.id, userId));
      if (!target) return NextResponse.json({ ok: false, error: "Account not found" }, { status: 404 });
      if (target.id === admin.id) {
        return NextResponse.json({ ok: false, error: "You can't change your own role" }, { status: 400 });
      }
      if (target.role === "admin" && role !== "admin") {
        const [otherAdmins] = await db
          .select({ n: count() })
          .from(users)
          .where(and(eq(users.role, "admin"), eq(users.status, "active"), sql`${users.id} <> ${userId}`));
        if (Number(otherAdmins?.n ?? 0) === 0) {
          return NextResponse.json(
            { ok: false, error: "This is the last active admin — promote another admin first" },
            { status: 400 }
          );
        }
      }
      await db
        .update(users)
        .set({ role: role as "customer" | "vendor" | "rider" | "admin" | "landlord" })
        .where(eq(users.id, userId));
      await auditLog(admin, "userRole", "user", userId, { from: target.role, to: role });
      return ok();
    }

    /* ---------- KYC light: confirm a vendor / rider identity ---------- */
    case "userVerify": {
      const userId = Number(body.id);
      const verified = Boolean(body.verified);
      const [target] = await db.select().from(users).where(eq(users.id, userId));
      if (!target) return NextResponse.json({ ok: false, error: "Account not found" }, { status: 404 });
      await db
        .update(users)
        .set({
          isVerified: verified,
          verifiedAt: verified ? new Date() : null,
          verifiedBy: verified ? admin.id : null,
        })
        .where(eq(users.id, userId));
      await auditLog(admin, "userVerify", "user", userId, { verified, from: target.isVerified });
      return ok();
    }

    /* ---------- hand out a temporary password ----------
       There is no email provider yet, so the admin sets it and passes it on.
       The password is never written to the audit log, and every existing
       session for that account is signed out. */
    case "userPasswordReset": {
      const userId = Number(body.id);
      const password = String(body.password ?? "");
      if (!isPasswordStrong(password)) {
        return NextResponse.json(
          { ok: false, error: "Temporary password needs at least 8 characters" },
          { status: 400 }
        );
      }
      const [target] = await db.select().from(users).where(eq(users.id, userId));
      if (!target) return NextResponse.json({ ok: false, error: "Account not found" }, { status: 404 });
      if (target.id === admin.id) {
        return NextResponse.json(
          { ok: false, error: "You can't reset your own password from here" },
          { status: 400 }
        );
      }
      await db
        .update(users)
        .set({
          passwordHash: hashPassword(password),
          mustChangePassword: true,
          failedLoginCount: 0,
          sessionVersion: target.sessionVersion + 1,
        })
        .where(eq(users.id, userId));
      await auditLog(admin, "userPasswordReset", "user", userId, {
        mustChangePassword: true,
        sessionsRevoked: true,
      });
      return ok();
    }

    /* ---------- danger zone: anonymise (soft delete) ----------
       Strips the personal data but keeps the orders, so the books stay
       correct and the person can no longer be identified from them. */
    case "userAnonymise": {
      const userId = Number(body.id);
      const [target] = await db.select().from(users).where(eq(users.id, userId));
      if (!target) return NextResponse.json({ ok: false, error: "Account not found" }, { status: 404 });
      if (target.id === admin.id) {
        return NextResponse.json({ ok: false, error: "You can't anonymise your own account" }, { status: 400 });
      }
      if (target.role === "admin") {
        const [otherAdmins] = await db
          .select({ n: count() })
          .from(users)
          .where(and(eq(users.role, "admin"), eq(users.status, "active"), sql`${users.id} <> ${userId}`));
        if (Number(otherAdmins?.n ?? 0) === 0) {
          return NextResponse.json(
            { ok: false, error: "This is the last active admin — promote another admin first" },
            { status: 400 }
          );
        }
      }
      /* A phone that cannot be dialled and cannot collide with a real
         subscriber number. */
      const anonPhone = `9${String(userId).padStart(8, "0")}`;
      await db
        .update(users)
        .set({
          name: "Deleted account",
          email: `deleted-${userId}@deleted.invalid`,
          username: `deleted_${userId}`,
          phone: anonPhone,
          sex: "prefer_not_to_say",
          dateOfBirth: null,
          passwordHash: null,
          status: "deleted",
          statusReason: "Anonymised by admin",
          statusChangedAt: new Date(),
          suspendedUntil: null,
          isVerified: false,
          verifiedAt: null,
          mustChangePassword: false,
          sessionVersion: target.sessionVersion + 1,
          anonymisedAt: new Date(),
          deletedAt: new Date(),
        })
        .where(eq(users.id, userId));
      await auditLog(admin, "userAnonymise", "user", userId, {
        from: { name: target.name, email: target.email, phone: target.phone },
      });
      return ok();
    }

    /* ---------- danger zone: hard delete ---------- */
    case "userDelete": {
      const userId = Number(body.id);
      const [target] = await db.select().from(users).where(eq(users.id, userId));
      if (!target) return NextResponse.json({ ok: false, error: "Account not found" }, { status: 404 });
      if (target.id === admin.id) {
        return NextResponse.json({ ok: false, error: "You can't delete your own account" }, { status: 400 });
      }
      if (target.role === "admin") {
        const [otherAdmins] = await db
          .select({ n: count() })
          .from(users)
          .where(and(eq(users.role, "admin"), eq(users.status, "active"), sql`${users.id} <> ${userId}`));
        if (Number(otherAdmins?.n ?? 0) === 0) {
          return NextResponse.json(
            { ok: false, error: "This is the last active admin — promote another admin first" },
            { status: 400 }
          );
        }
      }
      /* History that belongs to orders stays: orders.user_id is set to NULL by
         the foreign key, and the customer name/phone on the order is left
         alone so the books still balance. */
      await db.delete(users).where(eq(users.id, userId));
      await auditLog(admin, "userDelete", "user", userId, {
        name: target.name,
        role: target.role,
      });
      return ok();
    }

    /* ---------- bulk actions (one request, not N) ---------- */
    case "userBulk": {
      const ids = Array.isArray(body.ids) ? body.ids.map(Number).filter((n) => Number.isInteger(n) && n > 0) : [];
      const op = String(body.op ?? "");
      if (ids.length === 0) {
        return NextResponse.json({ ok: false, error: "Pick at least one account" }, { status: 400 });
      }
      if (ids.length > 200) {
        return NextResponse.json({ ok: false, error: "Do at most 200 accounts at a time" }, { status: 400 });
      }
      /* Never touch the admin running the action, and never leave the
         platform without an active admin. */
      const targets = await db.select().from(users).where(inArray(users.id, ids));
      const safe = targets.filter((t) => t.id !== admin.id);
      const reason = typeof body.reason === "string" ? body.reason.trim().slice(0, 300) : null;

      if (op === "suspend" || op === "ban") {
        const days = Number(body.days ?? 0);
        const suspendedUntil =
          op === "suspend" && Number.isFinite(days) && days > 0
            ? new Date(Date.now() + days * 24 * 60 * 60 * 1000)
            : null;
        for (const t of safe) {
          if (t.role === "admin") continue;
          await db
            .update(users)
            .set({
              status: op === "suspend" ? "suspended" : "banned",
              statusReason: reason,
              statusChangedAt: new Date(),
              suspendedUntil,
              sessionVersion: t.sessionVersion + 1,
            })
            .where(eq(users.id, t.id));
          await auditLog(admin, op === "suspend" ? "userSuspendBulk" : "userBanBulk", "user", t.id, {
            reason,
            until: suspendedUntil ? suspendedUntil.toISOString() : null,
          });
        }
      } else if (op === "restore") {
        for (const t of safe) {
          await db
            .update(users)
            .set({ status: "active", statusReason: null, suspendedUntil: null, statusChangedAt: new Date() })
            .where(eq(users.id, t.id));
          await auditLog(admin, "userRestoreBulk", "user", t.id, { from: t.status });
        }
      } else if (op === "verify" || op === "unverify") {
        const verified = op === "verify";
        for (const t of safe) {
          await db
            .update(users)
            .set({
              isVerified: verified,
              verifiedAt: verified ? new Date() : null,
              verifiedBy: verified ? admin.id : null,
            })
            .where(eq(users.id, t.id));
          await auditLog(admin, verified ? "userVerifyBulk" : "userUnverifyBulk", "user", t.id, {});
        }
      } else {
        return NextResponse.json({ ok: false, error: "Unknown bulk action" }, { status: 400 });
      }

      return NextResponse.json({ ok: true, data: { affected: safe.length, skipped: ids.length - safe.length } });
    }

    /* ---------- review moderation ---------- */
    case "reviewModerate": {
      const reviewId = Number(body.id);
      const hidden = Boolean(body.hidden);
      const reason = typeof body.reason === "string" ? body.reason.trim().slice(0, 300) : null;
      const [review] = await db.select().from(storeReviews).where(eq(storeReviews.id, reviewId));
      if (!review) return NextResponse.json({ ok: false, error: "Review not found" }, { status: 404 });
      await db
        .update(storeReviews)
        .set({ isHidden: hidden, flagReason: reason, moderatedBy: admin.id, moderatedAt: new Date() })
        .where(eq(storeReviews.id, reviewId));
      /* The storefront rating follows the visible reviews. */
      const rating = await recomputeStoreRating(review.storeId);
      await auditLog(admin, "reviewModerate", "store_review", reviewId, {
        hidden,
        reason,
        storeId: review.storeId,
        rating: rating.rating,
      });
      return ok();
    }

    case "productReviewModerate": {
      const reviewId = Number(body.id);
      const hidden = Boolean(body.hidden);
      const reason = typeof body.reason === "string" ? body.reason.trim().slice(0, 300) : null;
      const [review] = await db.select().from(productReviews).where(eq(productReviews.id, reviewId));
      if (!review) return NextResponse.json({ ok: false, error: "Review not found" }, { status: 404 });
      await db
        .update(productReviews)
        .set({ isHidden: hidden, flagReason: reason, moderatedBy: admin.id, moderatedAt: new Date() })
        .where(eq(productReviews.id, reviewId));
      await auditLog(admin, "productReviewModerate", "product_review", reviewId, {
        hidden,
        reason,
        productId: review.productId,
      });
      return ok();
    }

    /* ---------- recompute every store rating from its visible reviews ---------- */
    case "recomputeRatings": {
      const results = await recomputeAllStoreRatings();
      await auditLog(admin, "recomputeRatings", "store", null, { stores: results.length });
      return NextResponse.json({ ok: true, data: { results } });
    }

    /* ---------- the vendor agreement: create or publish a version ----------
       A draft is visible to admins but is never the version a vendor is
       asked to sign. Publishing is the gate: it is the point where the
       wording is final. */
    case "agreementVersion": {
      const version = String(body.version ?? "").trim();
      const title = String(body.title ?? "").trim();
      const text = String(body.body ?? "");
      const publish = Boolean(body.publish);
      if (!version || !title || text.trim().length < 50) {
        return NextResponse.json(
          { ok: false, error: "A version, a title and the full text are required" },
          { status: 400 }
        );
      }
      const existing = await db
        .select()
        .from(agreementVersions)
        .where(eq(agreementVersions.version, version))
        .limit(1);

      let row;
      if (existing[0]) {
        /* Editing the text of a published version would break the hash that
           signed vendors accepted, so only drafts are editable. */
        if (!existing[0].isDraft) {
          return NextResponse.json(
            { ok: false, error: "A published version cannot be edited — create a new version instead" },
            { status: 400 }
          );
        }
        [row] = await db
          .update(agreementVersions)
          .set({ title, body: text, isDraft: !publish })
          .where(eq(agreementVersions.id, existing[0].id))
          .returning();
      } else {
        [row] = await db
          .insert(agreementVersions)
          .values({ version, title, body: text, isDraft: !publish })
          .returning();
      }

      await auditLog(admin, publish ? "agreementPublish" : "agreementSave", "agreement", row.id, {
        version,
        title,
        published: publish,
      });
      return NextResponse.json({ ok: true, data: { version: row.version, published: !row.isDraft } });
    }

    /* ---------- Phase 1: verification console ---------- */
    case "verifyStore": {
      const badge = body.badge === "licensed" ? "licensed" : "verified";
      await db
        .update(stores)
        .set({ isVerified: true, status: "approved", badge })
        .where(eq(stores.id, Number(body.id)));
      await auditLog(admin, "verifyStore", "store", Number(body.id), { badge });
      return ok();
    }
    case "rejectStore": {
      await db
        .update(stores)
        .set({ isVerified: false, status: "rejected" })
        .where(eq(stores.id, Number(body.id)));
      await auditLog(admin, "rejectStore", "store", Number(body.id));
      return ok();
    }
    case "resetStore": {
      await db
        .update(stores)
        .set({ isVerified: false, status: "pending" })
        .where(eq(stores.id, Number(body.id)));
      await auditLog(admin, "resetStore", "store", Number(body.id));
      return ok();
    }
    case "verifyHouse": {
      await db.update(housing).set({ status: "verified" }).where(eq(housing.id, Number(body.id)));
      await auditLog(admin, "verifyHouse", "house", Number(body.id));
      return ok();
    }
    case "rejectHouse": {
      await db.update(housing).set({ status: "rejected" }).where(eq(housing.id, Number(body.id)));
      await auditLog(admin, "rejectHouse", "house", Number(body.id));
      return ok();
    }
    case "resetHouse": {
      await db.update(housing).set({ status: "pending" }).where(eq(housing.id, Number(body.id)));
      await auditLog(admin, "resetHouse", "house", Number(body.id));
      return ok();
    }

    /* ---------- Phase 3: Viewing requests & store rush mode ---------- */
    case "viewingStatus": {
      const id = Number(body.id);
      const status = String(body.status ?? "new");
      await db.update(viewingRequests).set({ status }).where(eq(viewingRequests.id, id));
      await auditLog(admin, "viewingStatus", "viewing", id, { status });
      return ok();
    }
    case "storeToggleOpen": {
      const [st] = await db.select().from(stores).where(eq(stores.id, Number(body.id)));
      if (!st) return NextResponse.json({ ok: false, error: "Store not found" }, { status: 404 });
      await db.update(stores).set({ isOpen: !st.isOpen }).where(eq(stores.id, st.id));
      await auditLog(admin, "storeToggleOpen", "store", st.id, { isOpen: !st.isOpen });
      return ok();
    }
    case "storePrepMinutes": {
      const id = Number(body.id);
      const prepMinutes = Number(body.prepMinutes);
      if (isNaN(prepMinutes) || prepMinutes < 5) return NextResponse.json({ ok: false, error: "Invalid prep time" }, { status: 400 });
      await db.update(stores).set({ prepMinutes }).where(eq(stores.id, id));
      await auditLog(admin, "storePrepMinutes", "store", id, { prepMinutes });
      return ok();
    }

    /* ---------- Phase 1: order exceptions & lifecycle ---------- */
    case "orderStatus": {
      const orderId = Number(body.id);
      const newStatus = String(body.status ?? "") as
        | "placed"
        | "accepted"
        | "preparing"
        | "ready"
        | "on_the_way"
        | "delivered"
        | "cancelled"
        | "rejected";
      const note = String(body.note ?? "");

      const [existing] = await db.select().from(orders).where(eq(orders.id, orderId));
      if (!existing) return NextResponse.json({ ok: false, error: "Order not found" }, { status: 404 });

      const log: StatusEntry[] = Array.isArray(existing.statusLog) ? [...existing.statusLog] : [];
      log.push({
        status: newStatus,
        at: new Date().toISOString(),
        note: note || `Status changed by admin (${admin.name})`,
      });

      const updateData: {
        status: typeof newStatus;
        statusLog: StatusEntry[];
        updatedAt: Date;
      } = {
        status: newStatus,
        statusLog: log,
        updatedAt: new Date(),
      };
      /* Delivering an order does not mean it was paid. Payment is confirmed
         separately by the vendor (markPaid) after the M-Pesa/cash receipt. */

      await db.update(orders).set(updateData).where(eq(orders.id, orderId));
      await auditLog(admin, "orderStatus", "order", orderId, { status: newStatus, note });
      return ok();
    }

    case "orderOverrideOtp": {
      const orderId = Number(body.id);
      const reason = String(body.reason ?? "").trim();
      if (reason.length < 3) {
        return NextResponse.json({ ok: false, error: "Please enter an override justification (min 3 chars)" }, { status: 400 });
      }

      const [existing] = await db.select().from(orders).where(eq(orders.id, orderId));
      if (!existing) return NextResponse.json({ ok: false, error: "Order not found" }, { status: 404 });

      const log: StatusEntry[] = Array.isArray(existing.statusLog) ? [...existing.statusLog] : [];
      log.push({
        status: "delivered",
        at: new Date().toISOString(),
        note: `[ADMIN OTP OVERRIDE] ${reason} (authorized by ${admin.name})`,
      });

      await db
        .update(orders)
        .set({
          status: "delivered",
          statusLog: log,
          updatedAt: new Date(),
        })
        .where(eq(orders.id, orderId));
      await auditLog(admin, "orderOverrideOtp", "order", orderId, { reason });
      return ok();
    }

    case "orderAssignRider": {
      const orderId = Number(body.id);
      const riderId = Number(body.riderId);

      const [existing] = await db.select().from(orders).where(eq(orders.id, orderId));
      if (!existing) return NextResponse.json({ ok: false, error: "Order not found" }, { status: 404 });

      const [rider] = await db.select().from(riders).where(eq(riders.id, riderId));
      if (!rider) return NextResponse.json({ ok: false, error: "Rider not found" }, { status: 404 });

      const log: StatusEntry[] = Array.isArray(existing.statusLog) ? [...existing.statusLog] : [];
      log.push({
        status: existing.status,
        at: new Date().toISOString(),
        note: `Assigned to rider ${rider.name} (${rider.phone}) by admin (${admin.name})`,
      });

      await db
        .update(orders)
        .set({
          riderId: rider.id,
          statusLog: log,
          updatedAt: new Date(),
        })
        .where(eq(orders.id, orderId));
      await auditLog(admin, "orderAssignRider", "order", orderId, { riderId });
      return ok();
    }

    /* ---------- Phase 1: pharmacy consultation moderation ---------- */
    case "consultStatus": {
      const consultId = Number(body.id);
      const status = String(body.status ?? "") as "pending" | "approved" | "rejected" | "dispensed";
      const note = body.note ? String(body.note) : undefined;

      const [c] = await db.select().from(consultations).where(eq(consultations.id, consultId));
      if (!c) return NextResponse.json({ ok: false, error: "Consultation not found" }, { status: 404 });

      const updateData: { status: typeof status; pharmacistNote?: string } = { status };
      if (note !== undefined) updateData.pharmacistNote = note;

      await db.update(consultations).set(updateData).where(eq(consultations.id, consultId));
      await auditLog(admin, "consultStatus", "consultation", consultId, { status, note: note ?? null });
      return ok();
    }

    /* ---------- Phase 1: community moderation ---------- */
    case "listingToggle": {
      const [l] = await db.select().from(listings).where(eq(listings.id, Number(body.id)));
      if (!l) return NextResponse.json({ ok: false, error: "Listing not found" }, { status: 404 });
      await db.update(listings).set({ isActive: !l.isActive }).where(eq(listings.id, l.id));
      await auditLog(admin, "listingToggle", "listing", l.id, { isActive: !l.isActive });
      return ok();
    }
    case "listingDelete": {
      await db.delete(listings).where(eq(listings.id, Number(body.id)));
      await auditLog(admin, "listingDelete", "listing", Number(body.id));
      return ok();
    }

    /* ---------- Phase 2: rider fleet & COD debt console ---------- */
    case "riderAdd": {
      const name = String(body.name ?? "").trim();
      const phone = String(body.phone ?? "").trim();
      const zoneId = Number(body.zoneId);
      const createAccount = Boolean(body.createAccount);
      const username = String(body.username ?? "").trim().toLowerCase();
      if (name.length < 2) return NextResponse.json({ ok: false, error: "Name too short" }, { status: 400 });
      if (phone.length < 9) return NextResponse.json({ ok: false, error: "Invalid phone number" }, { status: 400 });

      const [zone] = await db.select().from(zones).where(eq(zones.id, zoneId));
      if (!zone) return NextResponse.json({ ok: false, error: "Zone not found" }, { status: 404 });

      const [rider] = await db
        .insert(riders)
        .values({
          name,
          phone,
          zoneId,
          isActive: true,
          jobsCount: 0,
        })
        .returning();

      if (createAccount) {
        if (username.length < 3 || !/^[a-z0-9_]+$/.test(username)) {
          return NextResponse.json({ ok: false, error: "Username needs at least 3 chars (letters/numbers/underscore)" }, { status: 400 });
        }
        const normPhone = phone.replace(/\D/g, "");
        const phoneCanon = normPhone.startsWith("254") ? "0" + normPhone.slice(3) : normPhone.startsWith("0") ? normPhone : normPhone.length === 9 ? "0" + normPhone : normPhone;
        const [phoneTaken, userTaken] = await Promise.all([
          db.select({ id: users.id }).from(users).where(eq(users.phone, phoneCanon)),
          db.select({ id: users.id }).from(users).where(eq(users.username, username)),
        ]);
        if (phoneTaken[0]) return NextResponse.json({ ok: false, error: "Phone already has an account" }, { status: 409 });
        if (userTaken[0]) return NextResponse.json({ ok: false, error: "Username taken" }, { status: 409 });
        const [u] = await db.insert(users).values({ name, username, phone: phoneCanon, role: "rider" }).returning();
        await db.update(riders).set({ userId: u.id }).where(eq(riders.id, rider.id));
      }

      await auditLog(admin, "riderAdd", "rider", rider.id, { name, phone, accountCreated: createAccount });
      return ok();
    }

    case "riderToggle": {
      const [r] = await db.select().from(riders).where(eq(riders.id, Number(body.id)));
      if (!r) return NextResponse.json({ ok: false, error: "Rider not found" }, { status: 404 });
      await db.update(riders).set({ isActive: !r.isActive }).where(eq(riders.id, r.id));
      await auditLog(admin, "riderToggle", "rider", r.id, { isActive: !r.isActive });
      return ok();
    }

    case "riderCreateAccount": {
      const riderId = Number(body.id);
      const username = String(body.username ?? "").trim().toLowerCase();
      if (username.length < 3 || !/^[a-z0-9_]+$/.test(username)) {
        return NextResponse.json({ ok: false, error: "Username needs at least 3 chars (letters/numbers/underscore)" }, { status: 400 });
      }
      const [r] = await db.select().from(riders).where(eq(riders.id, riderId));
      if (!r) return NextResponse.json({ ok: false, error: "Rider not found" }, { status: 404 });
      if (r.userId) return NextResponse.json({ ok: false, error: "Rider already has an account" }, { status: 409 });
      const normPhone = r.phone.replace(/\D/g, "");
      const phoneCanon = normPhone.startsWith("254") ? "0" + normPhone.slice(3) : normPhone.startsWith("0") ? normPhone : normPhone.length === 9 ? "0" + normPhone : normPhone;
      const [phoneTaken, userTaken] = await Promise.all([
        db.select({ id: users.id }).from(users).where(eq(users.phone, phoneCanon)),
        db.select({ id: users.id }).from(users).where(eq(users.username, username)),
      ]);
      if (phoneTaken[0]) return NextResponse.json({ ok: false, error: "Phone already has an account" }, { status: 409 });
      if (userTaken[0]) return NextResponse.json({ ok: false, error: "Username taken" }, { status: 409 });
      const [u] = await db.insert(users).values({ name: r.name, username, phone: phoneCanon, role: "rider" }).returning();
      await db.update(riders).set({ userId: u.id }).where(eq(riders.id, r.id));
      await auditLog(admin, "riderCreateAccount", "rider", riderId, { userId: u.id, username });
      return ok();
    }

    case "riderSettleCod": {
      const riderId = Number(body.id);
      const [r] = await db.select().from(riders).where(eq(riders.id, riderId));
      if (!r) return NextResponse.json({ ok: false, error: "Rider not found" }, { status: 404 });

      /* Recompute server-side instead of trusting the client's figure:
         outstanding = delivered COD total − everything already recorded. */
      const codOrders = await db
        .select()
        .from(orders)
        .where(
          and(
            eq(orders.riderId, riderId),
            eq(orders.status, "delivered"),
            eq(orders.paymentMethod, "cod")
          )
        );
      const collected = codOrders.reduce((sum, o) => sum + o.total, 0);
      const already = (await db.select().from(codSettlements).where(eq(codSettlements.riderId, riderId)))
        .reduce((sum, c) => sum + c.amount, 0);
      const outstanding = Math.max(0, collected - already);

      if (outstanding === 0) {
        await auditLog(admin, "riderSettleCod", "rider", riderId, { amount: 0, note: "nothing outstanding" });
        return ok();
      }

      await db.insert(codSettlements).values({
        riderId,
        amount: outstanding,
        method: "mpesa",
        reference: typeof body.reference === "string" && body.reference.trim() ? body.reference.trim() : null,
        recordedBy: admin.id,
      });
      await auditLog(admin, "riderSettleCod", "rider", riderId, { amount: outstanding, collected, already });
      return ok();
    }

    /* ---------- Phase 2: the vendor fee ledger ----------
       Under the direct-to-vendor model the platform collects the fee from the
       vendor, so "mark paid" means "the vendor paid us". */
    case "storePayoutMark": {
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

      await auditLog(admin, "storePayoutMark", "store", storeId, {
        amount,
        linesSettled: result.settledIds.length,
        reference: body.reference ?? null,
      });
      return ok();
    }

    /* ---------- record a vendor's fee payment (any amount, any method) ---------- */
    case "vendorFeePayment": {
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

      await auditLog(admin, "vendorFeePayment", "store", storeId, {
        amount,
        method,
        linesSettled: result.settledIds.length,
        unapplied: result.remaining,
      });
      return NextResponse.json({ ok: true, data: { settled: result.settledIds.length, unapplied: result.remaining } });
    }

    /* ---------- write a fee off, or mark it disputed ---------- */
    case "vendorFeeAdjust": {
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

      await auditLog(admin, `vendorFee${action}`, "store", storeId, {
        lineId,
        amount: line.platformFee,
        from: line.status,
        to: nextStatus,
        reason,
      });
      return ok();
    }

    /* ---------- the daily fee ledger (what each vendor earned us that day) ---------- */
    case "vendorFeeLedger": {
      const day = String(body.day ?? new Date().toISOString().slice(0, 10));
      if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) {
        return NextResponse.json({ ok: false, error: "Bad date" }, { status: 400 });
      }
      const rows = await dailyFeeLedger(day);
      return NextResponse.json({ ok: true, data: { day, rows } });
    }

    /* ---------- per-store monetization plan (negotiated, toggled by admin) ----------
       Switch any store onto markup / commission / subscription / lead_fee / free.
       Existing orders keep the fee frozen at order time — this only affects new orders. */
    case "storeMonetization": {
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
      await auditLog(admin, "storeMonetization", "store", storeId, { plan });
      return ok();
    }

    /* ---------- existing catalog actions ---------- */
    case "dealFeature": {
      const [d] = await db.select().from(deals).where(eq(deals.id, Number(body.id)));
      if (!d) return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });
      await db.update(deals).set({ isFeatured: !d.isFeatured }).where(eq(deals.id, d.id));
      await auditLog(admin, "dealFeature", "deal", d.id, { isFeatured: !d.isFeatured });
      return ok();
    }

    case "typeToggle": {
      const [t] = await db.select().from(businessTypes).where(eq(businessTypes.id, Number(body.id)));
      if (!t) return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });
      await db.update(businessTypes).set({ isActive: !t.isActive }).where(eq(businessTypes.id, t.id));
      await auditLog(admin, "typeToggle", "business_type", t.id, { isActive: !t.isActive });
      return ok();
    }

    case "zoneAdd": {
      const name = String(body.name ?? "").trim();
      if (name.length < 2) return NextResponse.json({ ok: false, error: "Zone name too short" }, { status: 400 });
      const slug = slugify(name);
      const existing = await db.select().from(zones).where(eq(zones.slug, slug));
      if (existing[0]) return NextResponse.json({ ok: false, error: "Zone already exists" }, { status: 400 });
      const [zone] = await db
        .insert(zones)
        .values({ name, slug, description: "New zone — onboarding soon." })
        .returning();
      await auditLog(admin, "zoneAdd", "zone", zone.id, { name, slug });
      return ok();
    }

    default:
      return NextResponse.json({ ok: false, error: "Unknown action" }, { status: 400 });
  }
}
