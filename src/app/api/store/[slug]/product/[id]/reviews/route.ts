import { NextResponse } from "next/server";
import { db } from "@/db";
import { orders, productReviews, products, stores } from "@/db/schema";
import { and, desc, eq } from "drizzle-orm";
import { getSessionUser } from "@/lib/session";
import { rejectCrossSite } from "@/lib/csrf";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ slug: string; id: string }> }
) {
  const { slug, id } = await params;
  const productId = Number(id);
  if (!Number.isInteger(productId) || productId <= 0) {
    return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });
  }

  const [store] = await db.select().from(stores).where(eq(stores.slug, slug)).limit(1);
  if (!store) return NextResponse.json({ ok: false, error: "Store not found" }, { status: 404 });

  const [p] = await db
    .select({ id: products.id })
    .from(products)
    .where(and(eq(products.id, productId), eq(products.storeId, store.id)))
    .limit(1);
  if (!p) return NextResponse.json({ ok: false, error: "Product not found" }, { status: 404 });

  const rows = await db
    .select()
    .from(productReviews)
    .where(and(eq(productReviews.productId, productId), eq(productReviews.isHidden, false)))
    .orderBy(desc(productReviews.createdAt));

  return NextResponse.json({
    ok: true,
    reviews: rows.map((r) => ({
      id: r.id,
      customerName: r.customerName,
      rating: r.rating,
      comment: r.comment,
      isVerified: r.isVerified,
      createdAt: r.createdAt.toISOString(),
    })),
  });
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ slug: string; id: string }> }
) {
  const csrf = rejectCrossSite(req);
  if (csrf) return csrf;
  const { slug, id } = await params;
  const productId = Number(id);
  if (!Number.isInteger(productId) || productId <= 0) {
    return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });
  }

  const [store] = await db.select().from(stores).where(eq(stores.slug, slug)).limit(1);
  if (!store) return NextResponse.json({ ok: false, error: "Store not found" }, { status: 404 });

  const [p] = await db
    .select()
    .from(products)
    .where(and(eq(products.id, productId), eq(products.storeId, store.id)))
    .limit(1);
  if (!p) return NextResponse.json({ ok: false, error: "Product not found" }, { status: 404 });

  const user = await getSessionUser();
  if (!user) return NextResponse.json({ ok: false, error: "Sign in to review." }, { status: 401 });
  if (user.role === "vendor" || user.role === "admin") {
    return NextResponse.json(
      { ok: false, error: "Vendors can't review their own store's products." },
      { status: 403 }
    );
  }

  let body: { rating?: unknown; comment?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Bad request" }, { status: 400 });
  }

  const rating = Number(body.rating);
  if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
    return NextResponse.json({ ok: false, error: "Rate between 1 and 5 stars." }, { status: 400 });
  }
  const comment =
    typeof body.comment === "string" ? body.comment.trim().slice(0, 1000) : "";

  /* verified purchase: a delivered order from this store containing this product */
  const delivered = await db
    .select({ orderId: orders.id, items: orders.items })
    .from(orders)
    .where(
      and(
        eq(orders.storeId, store.id),
        eq(orders.customerPhone, user.phone),
        eq(orders.status, "delivered")
      )
    )
    .orderBy(desc(orders.createdAt))
    .limit(20);

  const match = delivered.find((o) =>
    o.items.some((i) => i.productId === productId)
  );

  /* One review per product per order — the database enforces it as well. */
  if (match?.orderId) {
    const [already] = await db
      .select({ id: productReviews.id })
      .from(productReviews)
      .where(and(eq(productReviews.productId, productId), eq(productReviews.orderId, match.orderId)));
    if (already) {
      return NextResponse.json(
        { ok: false, error: "You've already reviewed this item from that order." },
        { status: 409 }
      );
    }
  }

  let row: typeof productReviews.$inferSelect | undefined;
  try {
    [row] = await db
      .insert(productReviews)
      .values({
        productId,
        storeId: store.id,
        customerName: user.name,
        customerPhone: user.phone,
        rating: Math.round(rating) * 10,
        comment: comment || null,
        orderId: match?.orderId ?? null,
        isVerified: Boolean(match),
      })
      .returning();
  } catch (e) {
    if ((e as { code?: string }).code === "23505") {
      return NextResponse.json(
        { ok: false, error: "You've already reviewed this item from that order." },
        { status: 409 }
      );
    }
    throw e;
  }

  return NextResponse.json({
    ok: true,
    review: {
      id: row.id,
      customerName: row.customerName,
      rating: row.rating,
      comment: row.comment,
      isVerified: row.isVerified,
      createdAt: row.createdAt.toISOString(),
    },
  });
}
