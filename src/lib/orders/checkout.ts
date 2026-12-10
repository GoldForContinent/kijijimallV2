import { randomBytes, randomInt } from "node:crypto";
import { and, count, eq, gt, gte, sql } from "drizzle-orm";
import { db } from "@/db";
import { authEvents, orders, products, deals, stores, zones, orderPayments } from "@/db/schema";
import type { OrderItem } from "@/db/schema";
import { normalisePhone, generateDeliveryCode } from "@/lib/auth";
import { feePerUnit } from "@/lib/pricing";
import type { CheckoutRequest, CheckoutResponse } from "@/lib/apiContracts";
import { clientIp } from "@/lib/clientIp";
import { storePaymentDetails } from "@/lib/storePayment";

const ORDER_WINDOW_MS = 60 * 60 * 1000;
const MAX_ORDERS_PER_IP = 20;
const MAX_ORDERS_PER_PHONE = 10;

export { clientIp };

export async function tooManyOrders(phone: string, ip: string | null): Promise<boolean> {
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

export async function recordOrderEvent(phone: string, ip: string | null, userId: number | null) {
  try {
    await db.insert(authEvents).values({ identifier: `order:phone:${phone}`, ip, success: true, userId });
    if (ip) await db.insert(authEvents).values({ identifier: `order:ip:${ip}`, ip, success: true, userId });
  } catch {
    /* best effort */
  }
}

/** Thrown inside the checkout transaction to roll back stock reservations. */
export class CheckoutError extends Error {}

export type CartItemIn = CheckoutRequest["items"][number];
export type OrderBody = CheckoutRequest;

export type CheckoutFailure = { ok: false; status: number; error: string };
export type CheckoutSuccess = CheckoutResponse;

export async function placeCheckoutOrder(params: {
  body: OrderBody;
  ip: string | null;
  customerUserId: number | null;
  payOnDeliveryEnabled: boolean;
}): Promise<CheckoutFailure | CheckoutSuccess> {
  const { body, ip, customerUserId, payOnDeliveryEnabled } = params;
  const items = Array.isArray(body.items) ? body.items : [];
  if (items.length === 0) return { ok: false, status: 400, error: "Your basket is empty." };
  if (!body.customerName || body.customerName.trim().length < 2)
    return { ok: false, status: 400, error: "Please enter your name." };
  if (!/^\d{9,12}$/.test(body.customerPhone.replace(/\D/g, "")))
    return { ok: false, status: 400, error: "Please enter a valid phone number." };

  const wantsDelivery = body.payOnDelivery === true;
  if (wantsDelivery && !payOnDeliveryEnabled) {
    return { ok: false, status: 400, error: "Pay on delivery is not available right now." };
  }

  const paymentReference = String(body.paymentReference ?? "").trim().toUpperCase();
  if (!wantsDelivery && (paymentReference.length < 4 || paymentReference.length > 40)) {
    return {
      ok: false,
      status: 400,
      error: "Enter the M-Pesa code or bank reference from your payment message.",
    };
  }

  const normalizedPhone = normalisePhone(body.customerPhone);
  if (await tooManyOrders(normalizedPhone, ip)) {
    return { ok: false, status: 429, error: "Too many orders. Please try again later." };
  }

  const slugs = Array.from(new Set(items.map((i) => i.storeSlug)));
  if (slugs.length !== 1)
    return { ok: false, status: 400, error: "One store per basket. Your cart has items from two stores." };

  const [store] = await db.select().from(stores).where(eq(stores.slug, slugs[0]));
  if (!store) return { ok: false, status: 400, error: "Store not found." };
  if (!store.isVerified || store.status !== "approved")
    return { ok: false, status: 403, error: `${store.name} is being verified and can't take orders yet.` };
  if (!store.isOpen)
    return { ok: false, status: 400, error: `${store.name} is closed right now. Try again when they're open.` };

  const paymentDetails = storePaymentDetails(store);
  if (!wantsDelivery && !paymentDetails.ready) {
    return { ok: false, status: 400, error: `${store.name} has not added payment details yet.` };
  }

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
        return { ok: false, status: 400, error: "A deal in your basket just expired. Refresh the store and try again." };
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
        return { ok: false, status: 400, error: "An item in your basket is no longer available." };
      }
      if (prod.stock < qty) {
        return { ok: false, status: 400, error: `Only ${prod.stock} × ${prod.name} left in stock.` };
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

  /* Only accept a real pin. A half-entered or out-of-range pair is dropped
     rather than stored as a misleading map marker. */
  const cleanCoord = (v: unknown) => {
    if (typeof v === "string") return v.trim();
    if (typeof v === "number") return String(v);
    return "";
  };
  const latRaw = cleanCoord(body.dropOffLat);
  const lngRaw = cleanCoord(body.dropOffLng);
  let dropOffLat: string | null = null;
  let dropOffLng: string | null = null;
  if (latRaw && lngRaw) {
    const lat = Number(latRaw);
    const lng = Number(lngRaw);
    if (Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
      dropOffLat = lat.toFixed(6);
      dropOffLng = lng.toFixed(6);
    }
  }

  const placedLog: { status: "placed"; at: string }[] = [{ status: "placed", at: new Date().toISOString() }];
  const subtotal = resolved.reduce((a, i) => a + i.price * i.qty, 0);
  if (store.minOrder > 0 && subtotal < store.minOrder) {
    return { ok: false, status: 400, error: `Minimum order at ${store.name} is KSh ${store.minOrder}.` };
  }

  const deliveryFee = store.deliveryFee;
  const total = subtotal + deliveryFee;
  const otp = generateDeliveryCode();
  const orderNo = `KM-${(zone?.slug ?? "RFK").toUpperCase()}-${randomInt(1000, 10000)}`;
  const platformFee = resolved.reduce((a, i) => a + (i.platformFee ?? 0), 0);
  /* Random tracking secret: the customer's link carries it, so the delivery
     code and address are only visible to whoever holds that link. */
  const publicToken = randomBytes(18).toString("base64url");
  const customerPhone = normalizedPhone;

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
            throw new CheckoutError(`${op.name} just sold out. Refresh your basket and try again.`);
          }
        } else {
          const updated = await tx
            .update(deals)
            .set({ sold: sql`${deals.sold} + ${op.qty}` })
            .where(and(eq(deals.id, op.id), sql`${deals.sold} + ${op.qty} <= ${deals.stockLimit}`))
            .returning({ id: deals.id });
          if (updated.length === 0) {
            throw new CheckoutError(`The deal on ${op.name} just ended. Refresh the store and try again.`);
          }
        }
      }

      const [created] = await tx
        .insert(orders)
        .values({
          orderNo,
          zoneId: store.zoneId,
          storeId: store.id,
          userId: customerUserId ?? null,
          flowType: "shop",
          customerName: body.customerName.trim(),
          customerPhone,
          address: body.address?.trim(),
          notes: body.notes?.trim(),
          dropOffLat,
          dropOffLng,
          items: resolved,
          subtotal,
          deliveryFee,
          total,
          paymentMethod: wantsDelivery ? "cod" : paymentDetails.method,
          paymentStatus: "pending",
          paymentReference: paymentReference || null,
          platformFee,
          status: "placed",
          deliveryOtp: otp,
          publicToken,
          statusLog: placedLog,
        })
        .returning();

      /* Open the payment record now. The code is the customer's evidence of
         payment; the row stays pending until the vendor confirms the receipt. */
      await tx.insert(orderPayments).values({
        orderId: created.id,
        provider: wantsDelivery ? "cash" : paymentDetails.method,
        method: wantsDelivery ? "cash" : "manual",
        amount: created.total,
        status: "pending",
        payTo: wantsDelivery ? null : paymentDetails.payTo,
        till: wantsDelivery ? null : paymentDetails.accountNumber || null,
        providerRef: paymentReference || null,
        claimedAt: paymentReference ? new Date() : null,
        verification: paymentReference ? "claimed" : "unconfirmed",
        note: wantsDelivery ? "Pay on delivery" : paymentDetails.instructions || null,
      });

      return created;
    });
  } catch (e) {
    if (e instanceof CheckoutError) {
      return { ok: false, status: 400, error: e.message };
    }
    console.error("[orders] checkout failed:", e);
    return { ok: false, status: 500, error: "We couldn't place your order. Please try again." };
  }

  await recordOrderEvent(customerPhone, ip, customerUserId ?? null);

  return {
    ok: true,
    orderId: order.id,
    orderNo: order.orderNo,
    total: order.total,
    token: publicToken,
    customerPhone,
    storeName: store.name,
  };
}
