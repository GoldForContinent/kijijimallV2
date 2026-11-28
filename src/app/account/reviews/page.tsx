import { notFound, redirect } from "next/navigation";
import { privatePageMetadata } from "@/lib/seo";
import Link from "next/link";
import { ArrowLeft, Star, Edit2, Clock, PackageCheck } from "lucide-react";
import { db } from "@/db";
import { storeReviews, stores, orders, businessTypes } from "@/db/schema";
import { desc, eq, and } from "drizzle-orm";
import { getSessionUser } from "@/lib/session";
import { stars, ksh } from "@/lib/utils";
import { Button } from "@/components/ui";

export const dynamic = "force-dynamic";

export const metadata = privatePageMetadata("My reviews");

interface UserReview {
  id: number;
  storeName: string;
  storeSlug: string;
  rating: number; // stored as integer (45 = 4.5)
  comment: string | null;
  isVerified: boolean;
  createdAt: Date;
}

interface PendingReview {
  id: number;
  orderNo: string;
  storeId: number;
  storeName: string;
  storeSlug: string;
  total: number;
  createdAt: Date;
}

export default async function AccountReviewsPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  /* Past reviews written by this user */
  const pastReviews: UserReview[] = await db
    .select({
      id: storeReviews.id,
      storeName: stores.name,
      storeSlug: stores.slug,
      rating: storeReviews.rating,
      comment: storeReviews.comment,
      isVerified: storeReviews.isVerified,
      createdAt: storeReviews.createdAt,
    })
    .from(storeReviews)
    .innerJoin(stores, eq(storeReviews.storeId, stores.id))
    .where(eq(storeReviews.customerPhone, user.phone))
    .orderBy(desc(storeReviews.createdAt));

  /* Pending reviews: delivered orders from shop/menu/pharmacy stores
     that the user &apos;hasn&apos;t reviewed yet */
  const reviewedStoreRows = await db
    .select({ storeId: storeReviews.storeId })
    .from(storeReviews)
    .where(eq(storeReviews.customerPhone, user.phone));

  const reviewedIds = new Set(reviewedStoreRows.map((r) => r.storeId));

  const pendingReviews: PendingReview[] = await db
    .select({
      id: orders.id,
      orderNo: orders.orderNo,
      storeId: stores.id,
      storeName: stores.name,
      storeSlug: stores.slug,
      total: orders.total,
      createdAt: orders.createdAt,
    })
    .from(orders)
    .innerJoin(stores, eq(orders.storeId, stores.id))
    .innerJoin(businessTypes, eq(stores.businessTypeId, businessTypes.id))
    .where(
      and(
        eq(orders.customerPhone, user.phone),
        eq(orders.status, "delivered")
      )
    )
    .orderBy(desc(orders.createdAt));

  const reviewablePending = pendingReviews.filter(
    (p) => !reviewedIds.has(Number(p.storeId))
  );

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <Link
        href="/account"
        className="mb-4 inline-flex items-center gap-1.5 text-sm font-bold text-quiet transition hover:text-body"
      >
        <ArrowLeft className="h-4 w-4" /> Back to account
      </Link>

      <h1 className="font-display text-3xl font-extrabold tracking-tight mb-8">Your reviews</h1>

      {/* Pending reviews — prompt to review */}
      {reviewablePending.length > 0 && (
        <section className="mb-8">
          <h2 className="font-display text-lg font-extrabold mb-4">
            Share your experience
          </h2>
          <p className="mb-4 text-sm text-quiet">
            You recently received these orders. Help other shoppers by leaving a review.
          </p>
          <div className="space-y-3">
            {reviewablePending.map((p) => (
              <div key={p.id} className="rounded-(--radius-md) border border-edge p-4 bg-surface flex items-center justify-between">
                <div className="flex-1">
                  <p className="font-semibold">{p.storeName}</p>
                  <p className="text-xs text-quiet">Order {p.orderNo} · {ksh(p.total)}</p>
                </div>
                <Link
                  href={`/store/${p.storeSlug}/reviews`}
                  className="tap text-sm font-bold" style={{ color: "var(--km-primary)" }}
                >
                  Write a review
                </Link>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Past reviews */}
      <section>
        <h2 className="font-display text-lg font-extrabold mb-4">
          Past reviews ({pastReviews.length})
        </h2>
        {pastReviews.length === 0 ? (
          <div className="text-center py-12">
            <Star className="mx-auto h-12 w-12 text-faint" />
            <h3 className="mt-4 font-display text-lg font-extrabold">No reviews yet</h3>
            <p className="mt-1 text-sm text-quiet">You &apos;haven&apos;t reviewed any stores yet.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {pastReviews.map((r) => (
              <div key={r.id} className="rounded-(--radius-lg) border border-edge p-4 bg-surface">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-semibold">{r.storeName}</span>
                      {r.isVerified && (
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
                          Verified purchase
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1 mb-2">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <Star
                          key={star}
                          className={star <= Math.round(r.rating / 10) ? "fill-gold text-gold" : "text-edge"}
                        />
                      ))}
                      <span className="ml-2 text-xs text-quiet">
                        {new Date(r.createdAt).toLocaleDateString("en-KE", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })}
                      </span>
                    </div>
                    {r.comment && <p className="text-sm leading-relaxed">{r.comment}</p>}
                  </div>
                  <Link
                    href={`/store/${r.storeSlug}/reviews`}
                    className="tap text-sm font-bold transition hover:text-(--km-primary)"
                  >
                    View on store <Edit2 className="h-3.5 w-3.5 ml-1" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
