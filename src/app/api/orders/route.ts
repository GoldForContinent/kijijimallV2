import { NextResponse } from "next/server";
import { db } from "@/db";
import { orders, products, deals, stores, zones } from "@/db/schema";
import { and, eq, gt, sql } from "drizzle-orm";
import type { OrderItem } from "@/db/schema";
import { notifyByPhone } from "@/lib/notify";

export const dynamic = "force-dynamic";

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
  const { getSessionUser } = await import("@/lib/session");
  const user = await getSessionUser();
  const { searchParams } = new URL(req.url);
  const phoneParam = searchParams.get("phone");
  const phone = (phoneParam?.replace(/\D/g, "") || (user?.role === "customer" ? user.phone : "") || "").trim();

  if (!user) return NextResponse.json({ ok: false, error: "Sign in first." }, { status: 401 });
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

  const slugs = Array.from(new Set(items.map((i) => i.storeSlug)));
  if (slugs.length !== 1)
    return NextResponse.json({ ok: false, error: "One store per basket — your cart mixed two stores." }, { status: 400 });

  const [store] = await db.select().from(stores).where(eq(stores.slug, slugs[0]));
  if (!store) return NextResponse.json({ ok: false, error: "Store not found." }, { status: 400 });
  if (!store.isOpen)
    return NextResponse.json({ ok: false, error: `${store.name} is closed right now. Try again when they're open.` }, { status: 400 });

  const [zone] = await db.select().from(zones).where(eq(zones.id, store.zoneId));

  /* ---------- server-side price & stock verification (never trust the client) ---------- */
  const resolved: OrderItem[] = [];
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
       The fee is frozen onto the order below, so switching the store's plan mid-month
       never rewrites history. */
    const plan = store.monetizationPlan ?? "markup";
    const feePerUnit = (unitPrice: number) => {
      if (plan === "markup") {
        const raw = Math.round(unitPrice * ((store.markupPercent ?? 5) / 100));
        const floored = Math.max(store.markupFloorKes ?? 5, raw);
        return Math.min(store.markupCapKes ?? 50, floored);
      }
      if (plan === "commission" || plan === "subscription") {
        return Math.round(unitPrice * ((store.commissionPercent ?? 3) / 100));
      }
      return 0; // free / lead_fee
    };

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
      itemPlatformFee = feePerUnit(unit) * qty;
      itemBasePrice = unit - itemPlatformFee / qty;
      await db
        .update(deals)
        .set({ sold: sql`${deals.sold} + ${qty}` })
        .where(eq(deals.id, deal.id));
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
      itemPlatformFee = feePerUnit(unit) * qty;
      itemBasePrice = unit - itemPlatformFee / qty;
      await db.update(products).set({ stock: sql`${products.stock} - ${qty}` }).where(eq(products.id, prod.id));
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
  const otp = String(Math.floor(1000 + Math.random() * 9000));
  const orderNo = `KM-${(zone?.slug ?? "RFK").toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`;
  const platformFee = resolved.reduce((a, i) => a + (i.platformFee ?? 0), 0);

  const [order] = await db
    .insert(orders)
    .values({
      orderNo,
      zoneId: store.zoneId,
      storeId: store.id,
      flowType: "shop",
      customerName: body.customerName.trim(),
      customerPhone: body.customerPhone.trim(),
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
      statusLog: placedLog,
    })
    .returning();

  void notifyByPhone(
    body.customerPhone.trim(),
    "Order placed",
    `${store.name} — ${orderNo} · KSh ${order.total}. We'll update you as it moves.`,
    `/order/${order.id}`
  );

  return NextResponse.json({ ok: true, id: order.id, orderNo: order.orderNo, total: order.total, otp });
}
