import { NextResponse } from "next/server";
import { randomBytes, randomInt } from "node:crypto";
import { db } from "@/db";
import { authEvents, orders, products, deals, stores, zones, orderPayments } from "@/db/schema";
import { and, count, eq, gt, gte, sql } from "drizzle-orm";
import type { OrderItem } from "@/db/schema";
import { notifyByPhone } from "@/lib/notify";
import { generateDeliveryCode, normalisePhone } from "@/lib/auth";
import { feePerUnit } from "@/lib/pricing";
import { getSessionUser } from "@/lib/session";
import { rejectCrossSite } from "@/lib/csrf";

export const dynamic = "force-dynamic";

const ORDER_WINDOW_MS = 60 * 60 * 1000;
const MAX_ORDERS_PER_IP = 20;
const MAX_ORDERS_PER_PHONE = 10;

function clientIp(req: Request): string | null {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim() || null;
  return req.headers.get("x-real-ip") ?? null;
}

async function tooManyOrders(phone: string, ip: string | null): Promise<boolean> {
  const since = new Date(Date.now() - ORDER_WINDOW_MS);
  const phoneKey = `order:phone:${phone}`;
  const [byPhone] = await db
    .select({ n: count() })
    .from(authEvents)
    .where(and(eq(authEvents.identifier, phoneKey), gte(authEvents.createdAt, since)));
  if (Number(byPhone?.n ?? 0) >= MAX_ORDERS_PER_PHONE) return true;
  if (ip) {
    const [byIp] = await db
      .select({ n: count() })
      .from(authEvents)
      .where(and(eq(authEvents.identifier, `order:ip:${ip}`), gte(authEvents.createdAt, since)));
    if (Number(byIp?.n ?? 0) >= MAX_ORDERS_PER_IP) return true;
  }
  return false;
}

async function recordOrderEvent(phone: string, ip: string | null, userId: number | null) {
  try {
    await db.insert(authEvents).values({ identifier: `order:phone:${phone}`, ip, success: true, userId });
    if (ip) await db.insert(authEvents).values({ identifier: `order:ip:${ip}`, ip, success: true, userId });
  } catch {
    /* best effort */
  }
}

/** Thrown inside the checkout transaction to roll back stock reservations. */
class CheckoutError extends Error {}

interface CartItemIn {
  productId: number;
  dealId?: number;
  qty: number;
  options?: string;
  storeSlug: string;
  storeName: string;
}

interface OrderBody {
  items: CartItemIn[];
  customerName: string;
  customerPhone: string;
  address: string;
  notes?: string;
  dropOffLat?: string | null;
  dropOffLng?: string | null;
  /* Model B: platform fee is an invisible markup on the vendor's price.
     COD is disabled at launch — every checkout pays via M-Pesa to the
     vendor's sub-till. */
  paymentMethod: "mpesa";
}

/** Account tab inline view + /orders history lookup by phone. */
export async function GET(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ ok: false, error: "Sign in first." }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const phoneParam = searchParams.get("phone");
  /* Only admins may look up an arbitrary phone; everyone else is pinned to the
     number on their own account, so ?phone= can't be used to read strangers'
     order history. */
  const phone = normalisePhone(
    user.role === "admin" && phoneParam ? phoneParam : (user.phone ?? "")
  );
  if (!phone) return NextResponse.json({ ok: true, data: [] });

  const { desc } = await import("drizzle-orm");
  const rows = await db
    .select({
      id: orders.id,
      orderNo: orders.orderNo,
      total: orders.total,
      status: orders.status,
      createdAt: orders.createdAt,
      storeName: stores.name,
    })
    .from(orders)
    .innerJoin(stores, eq(orders.storeId, stores.id))
    .where(eq(orders.customerPhone, phone))
    .orderBy(desc(orders.createdAt))
    .limit(20);

  return NextResponse.json({
    ok: true,
    data: rows.map((o) => ({
      id: o.id,
      orderNo: o.orderNo,
      total: o.total,
      status: o.status,
      storeName: o.storeName,
      createdAt: o.createdAt.toISOString(),
    })),
  });
}

export async function POST(req: Request) {
  const csrf = rejectCrossSite(req);
  if (csrf) return csrf;
  let body: OrderBody;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Bad request" }, { status: 400 });
  }

  const items = Array.isArray(body.items) ? body.items : [];
  if (items.length === 0) return NextResponse.json({ ok: false, error: "Your basket is empty." }, { status: 400 });
  if (!body.customerName || body.customerName.trim().length < 2)
    return NextResponse.json({ ok: false, error: "Please enter your name." }, { status: 400 });
  if (!/^\d{9,12}$/.test(body.customerPhone.replace(/\D/g, "")))
    return NextResponse.json({ ok: false, error: "Please enter a valid phone number." }, { status: 400 });

  const ip = clientIp(req);
  const normalizedPhone = normalisePhone(body.customerPhone);
  if (await tooManyOrders(normalizedPhone, ip)) {
    return NextResponse.json({ ok: false, error: "Too many orders. Please try again later." }, { status: 429 });
  }

  /* Link the order to the signed-in customer when there is one. Guest
     checkout stays open and simply leaves user_id null. */
  const customerUser = await getSessionUser().catch(() => null);

  const slugs = Array.from(new Set(items.map((i) => i.storeSlug)));
  if (slugs.length !== 1)
    return NextResponse.json({ ok: false, error: "One store per basket — your cart mixed two stores." }, { status: 400 });

  const [store] = await db.select().from(stores).where(eq(stores.slug, slugs[0]));
  if (!store) return NextResponse.json({ ok: false, error: "Store not found." }, { status: 400 });
  if (!store.isOpen)
    return NextResponse.json({ ok: false, error: `${store.name} is closed right now. Try again when they're open.` }, { status: 400 });

  const [zone] = await db.select().from(zones).where(eq(zones.id, store.zoneId));

  /* ---------- server-side price & stock verification (never trust the client) ---------- */
  type StockOp =
    | { kind: "product"; id: number; qty: number; name: string }
    | { kind: "deal"; id: number; qty: number; name: string };

  const resolved: OrderItem[] = [];
  const stockOps: StockOp[] = [];
  const now = new Date();

  for (const it of items) {
    const qty = Math.max(1, Math.min(99, Math.floor(Number(it.qty) || 1)));
    let unit = 0;
    let name = "";
    let image: string | undefined;
    let dealId: number | undefined;
    let itemBasePrice = 0;
    let itemPlatformFee = 0;

    /* model b: per-store negotiated plan (see stores.monetizationPlan).
       - markup:       fee = clamp(price × %, floor, cap) per unit
       - commission:   fee = price × % (customer pays vendor's price, we take a cut)
       - subscription: fee = price × % (small commission on top of the flat monthly fee)
       - lead_fee / free: fee = 0 on the order itself (bookings / flat fee handled elsewhere)
       The rules live in src/lib/pricing.ts (one source of truth, unit tested).
       The fee is frozen onto the order below, so switching the store's plan mid-month
       never rewrites history. */
    const feeFor = (unitPrice: number) => feePerUnit(store, unitPrice);

    if (it.dealId) {
      const [deal] = await db
        .select()
        .from(deals)
        .where(and(eq(deals.id, Number(it.dealId)), eq(deals.isApproved, true), gt(deals.endsAt, now)));
      const [dealProd] = deal
        ? await db.select().from(products).where(eq(products.id, deal.productId))
        : [];
      if (!deal || !dealProd || deal.storeId !== store.id || deal.stockLimit - deal.sold < qty) {
        return NextResponse.json({ ok: false, error: "A deal in your basket just expired — refresh the store and try again." }, { status: 400 });
      }
      unit = deal.price;
      name = dealProd.name;
      image = dealProd.image ?? undefined;
      dealId = deal.id;
      itemPlatformFee = feeFor(unit) * qty;
      itemBasePrice = unit - itemPlatformFee / qty;
      /* Reserve inside the transaction below — never before the basket is valid. */
      stockOps.push({ kind: "deal", id: deal.id, qty, name: dealProd.name });
    } else {
      const [prod] = await db.select().from(products).where(and(eq(products.id, Number(it.productId)), eq(products.isActive, true)));
      if (!prod || prod.storeId !== store.id) {
        return NextResponse.json({ ok: false, error: "An item in your basket is no longer available." }, { status: 400 });
      }
      if (prod.stock < qty) {
        return NextResponse.json({ ok: false, error: `Only ${prod.stock} × ${prod.name} left in stock.` }, { status: 400 });
      }
      unit = prod.price;
      name = prod.name;
      image = prod.image ?? undefined;
      itemPlatformFee = feeFor(unit) * qty;
      itemBasePrice = unit - itemPlatformFee / qty;
      stockOps.push({ kind: "product", id: prod.id, qty, name: prod.name });
    }

    resolved.push({
      productId: Number(it.productId),
      dealId,
      name,
      image,
      price: unit,
      qty,
      options: it.options || undefined,
      storeId: store.id,
      storeSlug: store.slug,
      storeName: store.name,
      basePrice: itemBasePrice,
      platformFee: itemPlatformFee,
    });
  }

  const placedLog: { status: "placed"; at: string }[] = [{ status: "placed", at: new Date().toISOString() }];
  const subtotal = resolved.reduce((a, i) => a + i.price * i.qty, 0);
  if (store.minOrder > 0 && subtotal < store.minOrder) {
    return NextResponse.json(
      { ok: false, error: `Minimum order at ${store.name} is KSh ${store.minOrder}.` },
      { status: 400 }
    );
  }

  const deliveryFee = store.deliveryFee;
  const total = subtotal + deliveryFee;
  const otp = generateDeliveryCode();
  const orderNo = `KM-${(zone?.slug ?? "RFK").toUpperCase()}-${randomInt(1000, 10000)}`;
  const platformFee = resolved.reduce((a, i) => a + (i.platformFee ?? 0), 0);
  /* Random tracking secret: the customer's link carries it, so the delivery
     code and address are only visible to whoever holds that link. */
  const publicToken = randomBytes(18).toString("base64url");
  const customerPhone = normalisePhone(body.customerPhone);

  /* Stock is reserved and the order is written in one transaction: any failure
     (sold out, deal ended, insert error) rolls back every decrement, so a
     rejected checkout can never eat inventory. */
  let order: typeof orders.$inferSelect;
  try {
    order = await db.transaction(async (tx) => {
      for (const op of stockOps) {
        if (op.kind === "product") {
          const updated = await tx
            .update(products)
            .set({ stock: sql`${products.stock} - ${op.qty}` })
            .where(and(eq(products.id, op.id), gte(products.stock, op.qty)))
            .returning({ id: products.id });
          if (updated.length === 0) {
            throw new CheckoutError(`${op.name} just sold out — refresh your basket and try again.`);
          }
        } else {
          const updated = await tx
            .update(deals)
            .set({ sold: sql`${deals.sold} + ${op.qty}` })
            .where(and(eq(deals.id, op.id), sql`${deals.sold} + ${op.qty} <= ${deals.stockLimit}`))
            .returning({ id: deals.id });
          if (updated.length === 0) {
            throw new CheckoutError(`The deal on ${op.name} just ended — refresh the store and try again.`);
          }
        }
      }

      const [created] = await tx
        .insert(orders)
        .values({
          orderNo,
          zoneId: store.zoneId,
          storeId: store.id,
          userId: customerUser?.id ?? null,
          flowType: "shop",
          customerName: body.customerName.trim(),
          customerPhone,
          address: body.address?.trim(),
          notes: body.notes?.trim(),
          dropOffLat: body.dropOffLat ?? null,
          dropOffLng: body.dropOffLng ?? null,
          items: resolved,
          subtotal,
          deliveryFee,
          total,
          paymentMethod: "mpesa",
          paymentStatus: "pending",
          platformFee,
          status: "placed",
          deliveryOtp: otp,
          publicToken,
          statusLog: placedLog,
        })
        .returning();

      /* Open the payment record now. It stays `pending` until the vendor
         confirms the M-Pesa/cash receipt; a Daraja STK callback will update
         this same row. */
      await tx.insert(orderPayments).values({
        orderId: created.id,
        provider: "mpesa",
        method: "stk",
        amount: created.total,
        status: "pending",
        /* where the customer is told to send the money */
        payTo: store.mpesaTill ?? store.phone ?? null,
      });

      return created;
    });
  } catch (e) {
    if (e instanceof CheckoutError) {
      return NextResponse.json({ ok: false, error: e.message }, { status: 400 });
    }
    console.error("[orders] checkout failed:", e);
    return NextResponse.json(
      { ok: false, error: "We couldn't place your order. Please try again." },
      { status: 500 }
    );
  }

  await recordOrderEvent(customerPhone, ip, customerUser?.id ?? null);

  void notifyByPhone(
    customerPhone,
    "Order placed",
    `${store.name} — ${orderNo} · KSh ${order.total}. We'll update you as it moves.`,
    `/order/${order.id}?t=${publicToken}`
  );

  /* The OTP is deliberately NOT returned here — it lives behind the tracking
     token so that guessing an order id exposes nothing. */
  return NextResponse.json({
    ok: true,
    id: order.id,
    orderNo: order.orderNo,
    total: order.total,
    token: publicToken,
  });
}
