import { NextResponse } from "next/server";
import { db } from "@/db";
import { stores, storeReviews, orders, users, businessTypes } from "@/db/schema";
import { and, asc, desc, eq } from "drizzle-orm";
import { getSessionUser } from "@/lib/session";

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

  const reviews = await db
    .select()
    .from(storeReviews)
    .where(eq(storeReviews.storeId, store.id))
    .orderBy(desc(storeReviews.createdAt));

  return NextResponse.json({ ok: true, reviews });
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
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
    orderId = order?.id ?? null;
    isVerified = !!order;
  }

  const [review] = await db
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

  return NextResponse.json({ ok: true, review });
}
