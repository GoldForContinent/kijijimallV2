import { NextResponse } from "next/server";
import { db } from "@/db";
import { stores, storeReviews, orders, users, businessTypes } from "@/db/schema";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { getSessionUser } from "@/lib/session";
import { recomputeStoreRating } from "@/lib/reviews";
import { rejectCrossSite } from "@/lib/csrf";

export const dynamic = "force-dynamic";

async function resolveStore(slug: string) {
  const [row] = await db
    .select({ store: stores, flowType: businessTypes.flowType })
    .from(stores)
    .innerJoin(businessTypes, eq(stores.businessTypeId, businessTypes.id))
    .where(eq(stores.slug, slug));
  if (!row) return { error: "Store not found", store: null } as const;
  return { error: null, store: { ...row.store, flowType: row.flowType } } as const;
}

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;
  const { store, error } = await resolveStore(slug);
  if (error) return NextResponse.json({ ok: false, error }, { status: 404 });

  /* Reviews are public, but the reviewer's phone number is not. Select only
     the fields the storefront renders so the API never returns contact data. */
  const reviews = await db
    .select({
      id: storeReviews.id,
      customerName: storeReviews.customerName,
      rating: storeReviews.rating,
      comment: storeReviews.comment,
      isVerified: storeReviews.isVerified,
      createdAt: storeReviews.createdAt,
    })
    .from(storeReviews)
    .where(and(eq(storeReviews.storeId, store.id), eq(storeReviews.isHidden, false)))
    .orderBy(desc(storeReviews.createdAt));

  return NextResponse.json({ ok: true, reviews });
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const csrf = rejectCrossSite(req);
  if (csrf) return csrf;
  const { slug } = await params;
  const { store, error } = await resolveStore(slug);
  if (error) return NextResponse.json({ ok: false, error }, { status: 404 });

  const user = await getSessionUser();
  if (!user) return NextResponse.json({ ok: false, error: "Not signed in" }, { status: 401 });
  if (user.role === "vendor" || user.role === "admin")
    return NextResponse.json({ ok: false, error: "Vendors and admins cannot review stores" }, { status: 403 });

  /* Shops, restaurants, bakeries, pharmacies, reorder — verified purchases only.
     A customer may review only after a delivered order from this store.
     Services, houses, listings, and individual sellers — open to anyone. */
  const reviewableFlows = ["shop", "menu", "bakery", "pharmacy", "reorder"];
  const requiresVerifiedPurchase = reviewableFlows.includes(store.flowType);

  if (requiresVerifiedPurchase) {
    const [order] = await db
      .select()
      .from(orders)
      .where(
        and(
          eq(orders.storeId, store.id),
          eq(orders.customerPhone, user.phone),
          eq(orders.status, "delivered")
        )
      )
      .orderBy(desc(orders.createdAt))
      .limit(1);
    if (!order) {
      return NextResponse.json(
        { ok: false, error: "You can only review after a delivered order from this store" },
        { status: 403 }
      );
    }
  }

  let body: { rating?: number; comment?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Bad request" }, { status: 400 });
  }
  const rating = Number(body.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5)
    return NextResponse.json({ ok: false, error: "Rating must be 1-5" }, { status: 400 });

  let orderId: number | null = null;
  let isVerified = false;
  if (requiresVerifiedPurchase) {
    /* Pick the newest delivered order that has not been reviewed yet, so a
       customer who bought twice can review both orders. */
    const deliveredOrders = await db
      .select({ id: orders.id })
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

    const alreadyReviewed = deliveredOrders.length
      ? await db
          .select({ orderId: storeReviews.orderId })
          .from(storeReviews)
          .where(
            and(
              eq(storeReviews.storeId, store.id),
              inArray(
                storeReviews.orderId,
                deliveredOrders.map((o) => o.id)
              )
            )
          )
      : [];
    const reviewedIds = new Set(alreadyReviewed.map((r) => r.orderId));

    const nextOrder = deliveredOrders.find((o) => !reviewedIds.has(o.id));
    if (!nextOrder) {
      return NextResponse.json(
        { ok: false, error: "You've already reviewed this order." },
        { status: 409 }
      );
    }
    orderId = nextOrder.id;
    isVerified = true;
  }

  /* One review per delivered order. The database enforces it too (unique
     index), this is the friendly error message for it. */
  if (orderId) {
    const [already] = await db
      .select({ id: storeReviews.id })
      .from(storeReviews)
      .where(and(eq(storeReviews.storeId, store.id), eq(storeReviews.orderId, orderId)));
    if (already) {
      return NextResponse.json(
        { ok: false, error: "You've already reviewed this order." },
        { status: 409 }
      );
    }
  }

  let review: typeof storeReviews.$inferSelect | undefined;
  try {
    [review] = await db
      .insert(storeReviews)
      .values({
        storeId: store.id,
        customerName: user.name,
        customerPhone: user.phone,
        rating: rating * 10,
        comment: body.comment ?? null,
        orderId,
        isVerified,
      })
      .returning();
  } catch (e) {
    /* Lost a race with a second review for the same order. */
    if ((e as { code?: string }).code === "23505") {
      return NextResponse.json(
        { ok: false, error: "You've already reviewed this order." },
        { status: 409 }
      );
    }
    throw e;
  }

  /* Keep the storefront rating in step with the reviews underneath it. */
  await recomputeStoreRating(store.id);

  return NextResponse.json({
    ok: true,
    review: review
      ? {
          id: review.id,
          customerName: review.customerName,
          rating: review.rating,
          comment: review.comment,
          isVerified: review.isVerified,
          createdAt: review.createdAt,
        }
      : null,
  });
}
