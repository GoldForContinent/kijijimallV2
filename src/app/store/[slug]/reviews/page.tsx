import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Star, MessageCircle } from "lucide-react";
import { db } from "@/db";
import { stores, storeReviews } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { getSessionUser } from "@/lib/session";
import { stars } from "@/lib/utils";
import { Button } from "@/components/ui";
import { pageMetadata, privatePageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const [store] = await db
    .select({ name: stores.name, tagline: stores.tagline })
    .from(stores)
    .where(eq(stores.slug, slug))
    .limit(1);
  if (!store) return privatePageMetadata("Reviews not found");

  return pageMetadata({
    title: `Reviews for ${store.name}`,
    description: `Read customer reviews for ${store.name} on PataKaribu, including ratings and recent feedback.`,
    path: `/store/${encodeURIComponent(slug)}/reviews`,
  });
}

interface Review {
  id: number;
  customerName: string;
  rating: number; // stored as integer (45 = 4.5)
  comment: string | null;
  isVerified: boolean;
  createdAt: Date;
}

export default async function StoreReviewsPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [store] = await db.select().from(stores).where(eq(stores.slug, slug));
  if (!store) notFound();

  const reviews: Review[] = await db
    .select({
      id: storeReviews.id,
      customerName: storeReviews.customerName,
      rating: storeReviews.rating,
      comment: storeReviews.comment,
      isVerified: storeReviews.isVerified,
      createdAt: storeReviews.createdAt,
    })
    .from(storeReviews)
    .where(eq(storeReviews.storeId, store.id))
    .orderBy(desc(storeReviews.createdAt));

  const averageRating = store.rating / 10;

  const ratingBreakdown = [5, 4, 3, 2, 1].map((starsCount) => {
    const count = reviews.filter((r) => Math.round(r.rating / 10) === starsCount).length;
    const percentage = reviews.length > 0 ? (count / reviews.length) * 100 : 0;
    return { stars: starsCount, count, percentage };
  });

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <Link
        href={`/store/${slug}`}
        className="mb-4 inline-flex items-center gap-1.5 text-sm font-bold text-quiet transition hover:text-body"
      >
        <ArrowLeft className="h-4 w-4" /> Back to {store.name}
      </Link>

      <div className="mb-8">
        <h1 className="font-display text-3xl font-extrabold tracking-tight">Reviews for {store.name}</h1>
        <div className="mt-2 flex items-center gap-2">
          <p className="font-display price text-4xl font-extrabold">{averageRating.toFixed(1)}</p>
          <div className="flex items-center gap-0.5">
            {[1, 2, 3, 4, 5].map((star) => (
              <Star
                key={star}
                className={star <= Math.round(averageRating) ? "fill-gold text-gold" : "text-edge"}
              />
            ))}
          </div>
          <span className="font-semibold">{reviews.length} review{reviews.length !== 1 ? "s" : ""}</span>
        </div>
      </div>

      {/* Rating breakdown container */}
      <div className="mb-8 rounded-(--radius-lg) border border-edge p-4 bg-surface">
        <div className="flex items-center gap-3">
          <div className="w-16 text-right">
            <p className="font-display price text-4xl font-extrabold">{averageRating.toFixed(1)}</p>
            <div className="flex items-center gap-0.5">
              {[1, 2, 3, 4, 5].map((star) => (
                <Star
                  key={star}
                  className={star <= Math.round(averageRating) ? "fill-gold text-gold" : "text-edge"}
                />
              ))}
            </div>
            <span className="text-xs text-quiet">{reviews.length} reviews</span>
          </div>
          <div className="flex-1 space-y-2">
            {ratingBreakdown.map((b) => (
              <div key={b.stars} className="flex items-center gap-2 text-xs">
                <span className="w-8 font-semibold">{b.stars} star</span>
                <div className="flex-1 h-2 overflow-hidden rounded-full bg-mist">
                  <div className="h-full bg-gold transition-all" style={{ width: `${b.percentage}%` }} />
                </div>
                <span className="w-8 text-right text-quiet">{b.count}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {reviews.length === 0 ? (
        <div className="text-center py-12">
          <MessageCircle className="mx-auto h-12 w-12 text-faint" />
          <h2 className="mt-4 font-display text-lg font-extrabold">No reviews yet</h2>
          <p className="mt-1 text-sm text-quiet">Be the first to share your experience with {store.name}</p>
          <Button className="mt-4">
            <Link href={`/store/${slug}`}>Write a review</Link>
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          {reviews.map((review) => (
            <div key={review.id} className="rounded-(--radius-lg) border border-edge p-4 bg-surface">
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-semibold">{review.customerName}</span>
                    {review.isVerified && (
                      <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
                        Verified purchase
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1 mb-2">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star
                        key={star}
                        className={star <= Math.round(review.rating / 10) ? "fill-gold text-gold" : "text-edge"}
                      />
                    ))}
                    <span className="ml-2 text-xs text-quiet">
                      {new Date(review.createdAt).toLocaleDateString("en-KE", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })}
                    </span>
                  </div>
                  {review.comment && (
                    <p className="text-sm leading-relaxed">{review.comment}</p>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
