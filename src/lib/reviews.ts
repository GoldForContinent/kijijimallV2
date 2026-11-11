import "server-only";
import { db } from "@/db";
import { stores, storeReviews } from "@/db/schema";
import { and, eq, sql } from "drizzle-orm";

/* ==========================================================================
   Store rating integrity.

   `stores.rating` and `stores.review_count` were written by the seed data and
   never touched again — every storefront showed the same 4.5 no matter what
   customers said. This recomputes them from the reviews that are actually
   visible, so the number on the storefront matches the reviews underneath it.

   Ratings are stored as tenths (48 = 4.8) to match the existing convention.
   Moderated (hidden) reviews never count.
   ========================================================================== */

export async function recomputeStoreRating(storeId: number) {
  const [agg] = await db
    .select({
      count: sql<number>`count(*)::int`,
      rating: sql<number>`coalesce(round(avg(${storeReviews.rating})), 0)::int`,
    })
    .from(storeReviews)
    .where(and(eq(storeReviews.storeId, storeId), eq(storeReviews.isHidden, false)));

  const count = agg?.count ?? 0;
  const rating = agg?.rating ?? 0;

  await db.update(stores).set({ reviewCount: count, rating }).where(eq(stores.id, storeId));

  return { count, rating };
}

/** Recompute every store. Used by the admin console and by backfills. */
export async function recomputeAllStoreRatings() {
  const storeRows = await db.select({ id: stores.id }).from(stores);
  const results: Array<{ storeId: number; count: number; rating: number }> = [];
  for (const s of storeRows) {
    const r = await recomputeStoreRating(s.id);
    results.push({ storeId: s.id, ...r });
  }
  return results;
}
