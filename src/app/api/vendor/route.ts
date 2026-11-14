import { NextResponse } from "next/server";
import { db } from "@/db";
import {
  authEvents,
  orders,
  stores,
  products,
  storeCategories,
  deals,
  riders,
  users,
  zones,
  businessTypes,
  settings,
  consultations,
  vendorFeeLedger,
  orderPayments,
} from "@/db/schema";
import { and, asc, count, desc, eq, gt, gte, sql } from "drizzle-orm";
import { getSessionUser } from "@/lib/session";
import { generateDeliveryCode } from "@/lib/auth";
import { feePerUnit } from "@/lib/pricing";
import { accrueOrderFee, vendorFeeBalance } from "@/lib/fees";
import { acceptAgreement, currentAgreement, vendorAgreementStatus } from "@/lib/agreement";
import { rejectCrossSite } from "@/lib/csrf";

export const dynamic = "force-dynamic";

const VENDOR_MUTATION_WINDOW_MS = 15 * 60 * 1000;
const MAX_VENDOR_MUTATIONS_PER_USER = 120;
const MAX_VENDOR_MUTATIONS_PER_IP = 180;

function clientIp(req: Request): string | null {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim() || null;
  return req.headers.get("x-real-ip") ?? null;
}

async function tooManyVendorMutations(userId: number | null, ip: string | null): Promise<boolean> {
  const since = new Date(Date.now() - VENDOR_MUTATION_WINDOW_MS);
  if (userId != null) {
    const [byUser] = await db
      .select({ n: count() })
      .from(authEvents)
      .where(and(eq(authEvents.identifier, `vendor:mut:${userId}`), gte(authEvents.createdAt, since)));
    if (Number(byUser?.n ?? 0) >= MAX_VENDOR_MUTATIONS_PER_USER) return true;
  }
  if (ip) {
    const [byIp] = await db
      .select({ n: count() })
      .from(authEvents)
      .where(and(eq(authEvents.identifier, `vendor:mut:ip:${ip}`), gte(authEvents.createdAt, since)));
    if (Number(byIp?.n ?? 0) >= MAX_VENDOR_MUTATIONS_PER_IP) return true;
  }
  return false;
}

async function recordVendorMutation(userId: number | null, ip: string | null) {
  try {
    if (userId != null) await db.insert(authEvents).values({ identifier: `vendor:mut:${userId}`, ip, success: true, userId });
    if (ip) await db.insert(authEvents).values({ identifier: `vendor:mut:ip:${ip}`, ip, success: true, userId });
  } catch {
    /* best effort */
  }
}

/* Refill trades deliver in fixed windows; these are the defaults a store
   starts with and can edit. Persisted per store in the settings table under
   "deliveryWindows:<storeId>" so no schema change is needed. */
const DEFAULT_WINDOWS = ["Morning (8-10am)", "Midday (12-2pm)", "Evening (5-7pm)"];

/* Fee per unit for the store's negotiated monetization plan. Lives in
   src/lib/pricing.ts so the dashboard preview (basePrice/platformFee) and
   checkout always agree on the same number. */
function vendorFeeFor(store: typeof stores.$inferSelect, price: number): number {
  return feePerUnit(store, price);
}

async function myStore() {
  const user = await getSessionUser();
  if (!user) return { error: "Not signed in" as const, user: null, store: null };
  if (user.role === "customer") return { error: "Not a vendor account" as const, user, store: null };
  let store: typeof stores.$inferSelect | undefined;
  if (user.storeId) {
    [store] = await db.select().from(stores).where(eq(stores.id, user.storeId));
  }
  if (!store) {
    /* the account may still own a store it has not "selected" yet */
    [store] = await db.select().from(stores).where(eq(stores.ownerId, user.id));
  }
  /* Admins may inspect the vendor console against the first store. Everyone
     else must actually own a store — never fall back to store #1, which used
     to hand landlords and riders another vendor's orders and catalogue. */
  if (!store && user.role === "admin") {
    [store] = await db.select().from(stores).orderBy(sql`id`);
  }
  if (!store) return { error: "No store linked to this account" as const, user, store: null };
  return { error: null, user, store };
}

export async function GET() {
  const auth = await myStore();
  if (auth.error) return NextResponse.json({ ok: false, error: auth.error }, { status: 403 });
  const store = auth.store!;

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
      zone: zone?.name ?? "Rafiki",
      store: {
        id: store.id,
        name: store.name,
        tagline: store.tagline ?? "",
        mpesaTill: store.mpesaTill ?? "",
        legalName: store.legalName ?? "",
        registrationNumber: store.registrationNumber ?? "",
        feePhone: store.feePhone ?? "",
        isOpen: store.isOpen,
        deliveryFee: store.deliveryFee,
        minOrder: store.minOrder,
        prepMinutes: store.prepMinutes,
        flowType: bt?.flowType ?? "shop",
        group: bt?.group ?? "shop",
        status: store.status,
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

export async function POST(req: Request) {
  const csrf = rejectCrossSite(req);
  if (csrf) return csrf;
  const ip = clientIp(req);
  const preAuthUser = await getSessionUser().catch(() => null);
  if (await tooManyVendorMutations(preAuthUser?.id ?? null, ip)) {
    return NextResponse.json({ ok: false, error: "Too many requests. Please try again later." }, { status: 429 });
  }
  const auth = await myStore();
  if (auth.error) return NextResponse.json({ ok: false, error: auth.error }, { status: 403 });
  const store = auth.store!;

  let body: Record<string, unknown> = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Bad request" }, { status: 400 });
  }
  const action = String(body.action ?? "");

  const ok = () => NextResponse.json({ ok: true });
  await recordVendorMutation(auth.user?.id ?? preAuthUser?.id ?? null, ip);

  /* ---------- order lifecycle ---------- */
  type StatusVal = (typeof orders.$inferSelect)["status"];
  const orderActions = async (
    to: StatusVal,
    extra?: (o: typeof orders.$inferSelect, log: { status: string; at: string; note?: string }[]) => Partial<typeof orders.$inferSelect>
  ) => {
    const orderId = Number(body.orderId);
    const [o] = await db.select().from(orders).where(eq(orders.id, orderId));
    if (!o || o.storeId !== store.id) return NextResponse.json({ ok: false, error: "Order not found" }, { status: 404 });
    const log = [...o.statusLog, { status: to, at: new Date().toISOString() }];
    await db
      .update(orders)
      .set({ status: to, updatedAt: new Date(), statusLog: log, ...(extra ? extra(o, log) : {}) })
      .where(eq(orders.id, orderId));
    if (to === "delivered" && o.riderId) {
      await db.update(riders).set({ jobsCount: sql`${riders.jobsCount} + 1` }).where(eq(riders.id, o.riderId));
    }
    return ok();
  };

  /* A platform fee is earned when an order is both delivered and paid,
     whatever order those two events arrive in. The fee is what the vendor
     owes the platform under their agreement. */
  const settleIfDone = async (orderId: number) => {
    const [o] = await db.select().from(orders).where(eq(orders.id, orderId));
    if (!o || o.storeId !== store.id) return;
    if (o.status !== "delivered" || o.paymentStatus !== "paid") return;
    if (!o.platformFee || o.platformFee <= 0) return;
    await accrueOrderFee(o);
  };

  switch (action) {
    /* ---------- accept the vendor agreement ----------
       The acceptance is the evidence: which version, when, from where, and
       the hash of the exact text that was on screen. */
    case "agreementAccept": {
      const version = await currentAgreement();
      if (!version) {
        return NextResponse.json(
          { ok: false, error: "There is no agreement version open for acceptance yet" },
          { status: 400 }
        );
      }
      const typedName = String(body.typedName ?? "").trim();
      if (typedName.length < 3) {
        return NextResponse.json(
          { ok: false, error: "Type your full name to confirm you accept the agreement" },
          { status: 400 }
        );
      }
      const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;
      const userAgent = req.headers.get("user-agent") ?? null;
      const result = await acceptAgreement({
        storeId: store.id,
        userId: auth.user!.id,
        versionId: version.id,
        ip,
        userAgent,
        typedName,
      });
      if ("error" in result) {
        return NextResponse.json({ ok: false, error: result.error }, { status: 400 });
      }
      return ok();
    }

    case "accept": {
      const isMenu =
        (await db.select().from(businessTypes).where(eq(businessTypes.id, store.businessTypeId)))[0]?.flowType ===
        "menu";
      return orderActions(isMenu ? "preparing" : "accepted");
    }
    case "preparing":
      return orderActions("preparing");
    case "ready": {
      const riderId = body.riderId !== undefined && body.riderId !== null ? Number(body.riderId) : null;
      if (body.riderId !== undefined && body.riderId !== null && (!riderId || Number.isNaN(riderId))) {
        return NextResponse.json({ ok: false, error: "Pick a rider first" }, { status: 400 });
      }
      if (riderId) {
        const [rider] = await db.select().from(riders).where(eq(riders.id, riderId));
        if (!rider) return NextResponse.json({ ok: false, error: "Rider not found" }, { status: 404 });
      }
      return orderActions("ready", () => (riderId ? { riderId } : {}));
    }
    case "pickup":
      return orderActions("on_the_way");
    case "deliver": {
      const orderId = Number(body.orderId);
      await orderActions("delivered");
      await settleIfDone(orderId);
      return ok();
    }
    case "markPaid": {
      /* The vendor confirms they received the customer's M-Pesa or cash. */
      const orderId = Number(body.orderId);
      const [o] = await db.select().from(orders).where(eq(orders.id, orderId));
      if (!o || o.storeId !== store.id) {
        return NextResponse.json({ ok: false, error: "Order not found" }, { status: 404 });
      }
      if (o.paymentStatus !== "paid") {
        await db
          .update(orders)
          .set({ paymentStatus: "paid", updatedAt: new Date() })
          .where(eq(orders.id, orderId));

        /* Mirror the confirmation in the payment ledger: close the row that
           checkout opened, or record one if it never existed. */
        const pendingPayments = await db
          .select()
          .from(orderPayments)
          .where(and(eq(orderPayments.orderId, orderId), eq(orderPayments.status, "pending")));
        if (pendingPayments.length) {
          await db
            .update(orderPayments)
            .set({
              status: "paid",
              updatedAt: new Date(),
              /* the vendor checked their own M-Pesa statement */
              verification: "vendor_confirmed",
              confirmedBy: auth.user!.id,
              confirmedAt: new Date(),
            })
            .where(eq(orderPayments.id, pendingPayments[0].id));
        } else {
          await db.insert(orderPayments).values({
            orderId,
            provider: "mpesa",
            method: "manual",
            amount: o.total,
            status: "paid",
            verification: "vendor_confirmed",
            confirmedBy: auth.user!.id,
            confirmedAt: new Date(),
          });
        }
      }
      await settleIfDone(orderId);
      return ok();
    }
    case "reject":
      return orderActions("rejected");
    case "toggleOpen":
      await db.update(stores).set({ isOpen: !store.isOpen }).where(eq(stores.id, store.id));
      return ok();
    case "storeUpdate":
      await db
        .update(stores)
        .set({
          tagline: typeof body.tagline === "string" ? body.tagline : store.tagline,
          deliveryFee: Math.max(0, Number(body.deliveryFee) || 0),
          minOrder: Math.max(0, Number(body.minOrder) || 0),
          prepMinutes: Math.max(5, Number(body.prepMinutes) || 15),
          /* Where customers send the money. The till number is what the
             checkout shows them, so it has to be right. */
          mpesaTill:
            typeof body.mpesaTill === "string"
              ? body.mpesaTill.trim().slice(0, 40) || null
              : undefined,
          /* Who the vendor is — the agreement is signed by a named business. */
          legalName:
            typeof body.legalName === "string"
              ? body.legalName.trim().slice(0, 120) || null
              : undefined,
          registrationNumber:
            typeof body.registrationNumber === "string"
              ? body.registrationNumber.trim().slice(0, 60) || null
              : undefined,
          feePhone:
            typeof body.feePhone === "string"
              ? body.feePhone.trim().slice(0, 20) || null
              : undefined,
        })
        .where(eq(stores.id, store.id));
      return ok();
    case "productAdd": {
      const name = String(body.name ?? "").trim();
      const price = Number(body.price);
      if (name.length < 2 || !Number.isFinite(price) || price <= 0)
        return NextResponse.json({ ok: false, error: "Give the product a name and a price." }, { status: 400 });
      const platformFee = vendorFeeFor(store, price);
      const basePrice = Math.round(price - platformFee);
      const [p] = await db
        .insert(products)
        .values({
          storeId: store.id,
          categoryId: body.categoryId ? Number(body.categoryId) : null,
          name,
          description: typeof body.description === "string" && body.description.trim() ? body.description.trim() : null,
          price: Math.round(price),
          basePrice,
          platformFee,
          stock: Math.max(1, Number(body.stock) || 10),
          options: Array.isArray(body.options) ? body.options : null,
          image: null,
        })
        .returning();
      void p;
      return ok();
    }
    case "productStock": {
      const pid = Number(body.productId);
      const [prod] = await db.select().from(products).where(eq(products.id, pid));
      if (!prod || prod.storeId !== store.id) return NextResponse.json({ ok: false, error: "Product not found" }, { status: 404 });
      const level = body.level !== undefined ? Math.max(0, Number(body.level) || 0) : null;
      await db
        .update(products)
        .set({ stock: level !== null ? level : body.out ? 0 : 50 })
        .where(eq(products.id, pid));
      return ok();
    }
    case "productPrice": {
      const pid = Number(body.productId);
      const price = Number(body.price);
      const [prod] = await db.select().from(products).where(eq(products.id, pid));
      if (!prod || prod.storeId !== store.id) return NextResponse.json({ ok: false, error: "Product not found" }, { status: 404 });
      if (!Number.isFinite(price) || price <= 0) return NextResponse.json({ ok: false, error: "Invalid price" }, { status: 400 });
      const platformFee = vendorFeeFor(store, price);
      const basePrice = Math.round(price - platformFee);
      await db
        .update(products)
        .set({ price: Math.round(price), basePrice, platformFee })
        .where(eq(products.id, pid));
      return ok();
    }
    /* ---------- bulk price edit (shop dashboard) ---------- */
    case "productPriceBulk": {
      const edits = Array.isArray(body.edits) ? (body.edits as { productId: number; price: number }[]) : [];
      if (edits.length === 0) return NextResponse.json({ ok: false, error: "Nothing to update" }, { status: 400 });
      for (const e of edits) {
        const p = Number(e.price);
        if (!Number.isFinite(p) || p <= 0) continue;
        const platformFee = vendorFeeFor(store, p);
        const basePrice = Math.round(p - platformFee);
        await db
          .update(products)
          .set({ price: Math.round(p), basePrice, platformFee })
          .where(and(eq(products.id, Number(e.productId)), eq(products.storeId, store.id)));
      }
      return ok();
    }
    /* ---------- product details / edit (shop + menu) ---------- */
    case "productUpdate": {
      const pid = Number(body.productId);
      const [prod] = await db.select().from(products).where(eq(products.id, pid));
      if (!prod || prod.storeId !== store.id)
        return NextResponse.json({ ok: false, error: "Product not found" }, { status: 404 });
      const patch: Partial<typeof products.$inferInsert> = {};
      if (typeof body.name === "string" && body.name.trim().length >= 2) patch.name = body.name.trim();
      if (body.description !== undefined)
        patch.description = typeof body.description === "string" ? body.description : null;
      if (body.price !== undefined) {
        const p = Number(body.price);
        if (Number.isFinite(p) && p > 0) {
          patch.price = Math.round(p);
          patch.platformFee = vendorFeeFor(store, p);
          patch.basePrice = Math.round(p - patch.platformFee);
        }
      }
      if (body.stock !== undefined) patch.stock = Math.max(0, Number(body.stock) || 0);
      if (body.categoryId !== undefined) patch.categoryId = body.categoryId ? Number(body.categoryId) : null;
      if (body.isActive !== undefined) patch.isActive = !!body.isActive;
      if (body.options !== undefined)
        patch.options = Array.isArray(body.options)
          ? (body.options as NonNullable<typeof products.$inferInsert["options"]>)
          : null;
      if (Object.keys(patch).length === 0) return ok();
      await db.update(products).set(patch).where(eq(products.id, pid));
      return ok();
    }
    case "productDelete": {
      const pid = Number(body.productId);
      const [prod] = await db.select().from(products).where(eq(products.id, pid));
      if (!prod || prod.storeId !== store.id)
        return NextResponse.json({ ok: false, error: "Product not found" }, { status: 404 });
      /* soft delete — keeps past order history intact */
      await db.update(products).set({ isActive: false }).where(eq(products.id, pid));
      return ok();
    }
    /* ---------- categories (shop sections and menu courses) ---------- */
    case "categoryAdd": {
      const name = String(body.name ?? "").trim();
      if (name.length < 2) return NextResponse.json({ ok: false, error: "Give the section a name." }, { status: 400 });
      const existing = await db.select().from(storeCategories).where(eq(storeCategories.storeId, store.id));
      await db.insert(storeCategories).values({
        storeId: store.id,
        name,
        sortOrder: existing.length + 1,
      });
      return ok();
    }
    case "categoryRename": {
      const cid = Number(body.categoryId);
      const name = String(body.name ?? "").trim();
      if (name.length < 2) return NextResponse.json({ ok: false, error: "Name too short" }, { status: 400 });
      const [cat] = await db.select().from(storeCategories).where(eq(storeCategories.id, cid));
      if (!cat || cat.storeId !== store.id)
        return NextResponse.json({ ok: false, error: "Section not found" }, { status: 404 });
      await db.update(storeCategories).set({ name }).where(eq(storeCategories.id, cid));
      return ok();
    }
    case "categoryDelete": {
      const cid = Number(body.categoryId);
      const [cat] = await db.select().from(storeCategories).where(eq(storeCategories.id, cid));
      if (!cat || cat.storeId !== store.id)
        return NextResponse.json({ ok: false, error: "Section not found" }, { status: 404 });
      await db.update(products).set({ categoryId: null }).where(eq(products.categoryId, cid));
      await db.delete(storeCategories).where(eq(storeCategories.id, cid));
      return ok();
    }
    case "categoryMove": {
      const cid = Number(body.categoryId);
      const dir = body.direction === "up" ? -1 : 1;
      const [cat] = await db.select().from(storeCategories).where(eq(storeCategories.id, cid));
      if (!cat || cat.storeId !== store.id)
        return NextResponse.json({ ok: false, error: "Section not found" }, { status: 404 });
      const siblings = await db
        .select()
        .from(storeCategories)
        .where(eq(storeCategories.storeId, store.id))
        .orderBy(asc(storeCategories.sortOrder), asc(storeCategories.id));
      const idx = siblings.findIndex((c) => c.id === cid);
      const swapWith = siblings[idx + dir];
      if (!swapWith) return ok();
      await db.update(storeCategories).set({ sortOrder: swapWith.sortOrder }).where(eq(storeCategories.id, cat.id));
      await db.update(storeCategories).set({ sortOrder: cat.sortOrder }).where(eq(storeCategories.id, swapWith.id));
      return ok();
    }
    /* ---------- busy mode (menu dashboard) ---------- */
    case "busyMode": {
      const minutes = Math.max(5, Math.min(180, Number(body.minutes) || 30));
      await db.update(stores).set({ isOpen: false, prepMinutes: minutes }).where(eq(stores.id, store.id));
      return ok();
    }
    /* ---------- delivery windows (reorder dashboard) ---------- */
    case "deliveryWindowsSave": {
      const raw = Array.isArray(body.windows) ? (body.windows as unknown[]) : [];
      const windows = raw.map((w) => String(w).trim()).filter((w) => w.length >= 3);
      if (windows.length === 0)
        return NextResponse.json({ ok: false, error: "Keep at least one delivery window." }, { status: 400 });
      const key = `deliveryWindows:${store.id}`;
      const [existing] = await db.select().from(settings).where(eq(settings.key, key));
      if (existing) {
        await db.update(settings).set({ value: JSON.stringify(windows) }).where(eq(settings.id, existing.id));
      } else {
        await db.insert(settings).values({ key, value: JSON.stringify(windows) });
      }
      return ok();
    }
    /* ---------- pharmacy: review a consultation, then dispense ---------- */
    case "consultReply": {
      const cid = Number(body.consultationId);
      const [c] = await db.select().from(consultations).where(eq(consultations.id, cid));
      if (!c || c.storeId !== store.id)
        return NextResponse.json({ ok: false, error: "Request not found" }, { status: 404 });
      const status = body.status === "rejected" ? "rejected" : "approved";
      const note = String(body.note ?? "").trim();
      if (note.length < 3)
        return NextResponse.json({ ok: false, error: "Write a short note for the customer." }, { status: 400 });

      /* what the pharmacist decided to dispense */
      const chosen = Array.isArray(body.items) ? (body.items as { productId: number; qty: number }[]) : [];
      const items: NonNullable<typeof consultations.$inferInsert["items"]> = [];
      for (const pick of chosen) {
        const [p] = await db.select().from(products).where(eq(products.id, Number(pick.productId)));
        if (!p || p.storeId !== store.id) continue;
        const qty = Math.max(1, Number(pick.qty) || 1);
        items.push({
          productId: p.id,
          name: p.name,
          image: p.image ?? undefined,
          price: p.price,
          qty,
          storeId: store.id,
          storeSlug: store.slug,
          storeName: store.name,
        });
      }
      if (status === "approved" && items.length === 0)
        return NextResponse.json(
          { ok: false, error: "Pick at least one item to dispense, or reject the request." },
          { status: 400 }
        );

      await db
        .update(consultations)
        .set({ status, pharmacistNote: note, items })
        .where(eq(consultations.id, cid));
      return ok();
    }
    case "consultDispense": {
      const cid = Number(body.consultationId);
      const [c] = await db.select().from(consultations).where(eq(consultations.id, cid));
      if (!c || c.storeId !== store.id)
        return NextResponse.json({ ok: false, error: "Request not found" }, { status: 404 });
      if (c.status !== "approved" || c.items.length === 0)
        return NextResponse.json({ ok: false, error: "Review this request before dispensing." }, { status: 400 });

      const subtotal = c.items.reduce((a, i) => a + i.price * i.qty, 0);
      const total = subtotal + store.deliveryFee;
      const orderNo = `PH${Date.now().toString().slice(-8)}`;
      const [created] = await db
        .insert(orders)
        .values({
          orderNo,
          zoneId: store.zoneId,
          storeId: store.id,
          flowType: "pharmacy",
          customerName: c.customerName,
          customerPhone: c.customerPhone,
          address: "Prescription collection",
          notes: `Pharmacist note: ${c.pharmacistNote ?? ""}`,
          items: c.items,
          subtotal,
          deliveryFee: store.deliveryFee,
          total,
          paymentMethod: "cod",
          paymentStatus: "pending",
          status: "accepted",
          deliveryOtp: generateDeliveryCode(),
          statusLog: [{ status: "accepted", at: new Date().toISOString(), note: "Dispensed after pharmacist review" }],
        })
        .returning();
      await db
        .update(consultations)
        .set({ status: "dispensed", orderId: created.id })
        .where(eq(consultations.id, cid));
      return ok();
    }
    case "dealAdd": {
      const pid = Number(body.productId);
      const price = Number(body.price);
      const [prod] = await db.select().from(products).where(eq(products.id, pid));
      if (!prod || prod.storeId !== store.id) return NextResponse.json({ ok: false, error: "Product not found" }, { status: 404 });
      if (!Number.isFinite(price) || price <= 0 || price >= prod.price)
        return NextResponse.json({ ok: false, error: "Deal price must be below the normal price." }, { status: 400 });
      await db.insert(deals).values({
        productId: pid,
        storeId: store.id,
        price: Math.round(price),
        stockLimit: Math.max(1, Number(body.stockLimit) || 10),
        sold: 0,
        endsAt: new Date(Date.now() + (Number(body.hours) || 24) * 3600_000),
        isApproved: true,
      });
      return ok();
    }
    default:
      return NextResponse.json({ ok: false, error: "Unknown action" }, { status: 400 });
  }
}
