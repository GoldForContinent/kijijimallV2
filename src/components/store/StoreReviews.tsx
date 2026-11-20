"use client";

import { useState } from "react";
import { Star, MessageSquare, ThumbsUp, Flag, ExternalLink } from "lucide-react";
import { Button, Card, Field, inputCls } from "@/components/ui";
import { cn, stars } from "@/lib/utils";
import Link from "next/link";

interface Review {
  id: number;
  customerName: string;
  rating: number; // 1-5 stored as integer (e.g., 45 = 4.5)
  comment: string | null;
  isVerified: boolean;
  createdAt: string;
}

interface StoreReviewsProps {
  reviews: Review[];
  storeRating: number;
  reviewCount: number;
  storeId: number;
  storeSlug: string;
  storeName: string;
}

export function StoreReviews({
  reviews,
  storeRating,
  reviewCount,
  storeId,
  storeSlug,
  storeName,
}: StoreReviewsProps) {
  const [showForm, setShowForm] = useState(false);
  const [selectedRating, setSelectedRating] = useState(0);
  const [comment, setComment] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const visibleReviews = reviews.slice(0, 2);
  const averageRating = storeRating / 10; // Convert from integer (45) to decimal (4.5)

  const submitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedRating === 0) {
      setToast("Please select a star rating");
      return;
    }
    if (!comment.trim()) {
      setToast("Please write a review");
      return;
    }

    setSubmitting(true);
    setToast(null);
    try {
      const res = await fetch(`/api/store/${storeSlug}/reviews`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rating: selectedRating,
          comment: comment.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setToast(data.error ?? "Could not submit review");
        return;
      }

      const newReview: Review = {
        id: data.review.id,
        customerName: data.review.customerName,
        rating: data.review.rating,
        comment: data.review.comment,
        isVerified: data.review.isVerified,
        createdAt: data.review.createdAt,
      };

      setShowForm(false);
      setSelectedRating(0);
      setComment("");
      setToast("Review submitted! Thank you for your feedback.");
      setTimeout(() => setToast(null), 3000);
    } catch {
      setToast("Network error. Check your connection.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <section className="mt-8">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-display text-lg font-extrabold">Customer reviews</h3>
            <p className="mt-1 text-sm text-quiet">What people are saying about {storeName}</p>
          </div>
          <Button
            onClick={() => setShowForm(!showForm)}
            size="sm"
            variant={showForm ? "outline" : "primary"}
            disabled={submitting}
          >
            <MessageSquare className="h-4 w-4" /> {showForm ? "Cancel" : "Write a review"}
          </Button>
        </div>

        {/* Rating summary */}
        <Card className="mt-4 p-5">
          <div className="flex items-center gap-6">
            <div className="text-center">
              <p className="font-display price text-4xl font-extrabold">{averageRating.toFixed(1)}</p>
              <div className="mt-1 flex items-center justify-center gap-0.5">
                {[1, 2, 3, 4, 5].map((star) => (
                  <Star
                    key={star}
                    className={cn(
                      "h-4 w-4",
                      star <= Math.round(averageRating) ? "fill-gold text-gold" : "text-edge"
                    )}
                  />
                ))}
              </div>
              <p className="mt-1 text-xs text-quiet">{reviewCount} reviews</p>
            </div>
            <div className="flex-1 space-y-1.5">
              {[5, 4, 3, 2, 1].map((starsCount) => {
                const count = reviews.filter((r) => Math.round(r.rating / 10) === starsCount).length;
                const percentage = reviewCount > 0 ? (count / reviewCount) * 100 : 0;
                return (
                  <div key={starsCount} className="flex items-center gap-2 text-xs">
                    <span className="w-8 font-semibold">{starsCount} star</span>
                    <div className="flex-1 h-2 overflow-hidden rounded-full bg-mist">
                      <div
                        className="h-full bg-gold transition-all"
                        style={{ width: `${percentage}%` }}
                      />
                    </div>
                    <span className="w-8 text-right text-quiet">{count}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </Card>

        {/* Review form */}
        {showForm && (
          <Card className="mt-4 p-5">
            <h4 className="font-display text-base font-extrabold">Write a review</h4>
            <p className="mt-1 text-sm text-quiet">Share your experience with {storeName}</p>
            <form onSubmit={submitReview} className="mt-4">
              <Field label="Your rating">
                <div className="flex gap-1">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setSelectedRating(star)}
                      className="tap"
                      aria-label={`Rate ${star} stars`}
                    >
                      <Star
                        className={cn(
                          "h-6 w-6 transition",
                          star <= selectedRating ? "fill-gold text-gold" : "text-edge hover:text-gold/70"
                        )}
                      />
                    </button>
                  ))}
                </div>
              </Field>
              <Field label="Your review" className="mt-4">
                <textarea
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Tell others about your experience..."
                  rows={4}
                  className={inputCls}
                />
              </Field>
              <div className="mt-4 flex gap-2">
                <Button type="submit" size="lg" disabled={submitting}>
                  {submitting ? (
                    <span className="flex items-center gap-2">
                      <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-transparent border-t-current" />
                      Submitting…
                    </span>
                  ) : (
                    "Submit review"
                  )}
                </Button>
                <Button type="button" onClick={() => setShowForm(false)} variant="outline" size="lg" disabled={submitting}>
                  Cancel
                </Button>
              </div>
            </form>
          </Card>
        )}

        {/* Reviews list */}
        <div className="mt-6 space-y-4">
          {visibleReviews.length === 0 ? (
            <Card className="p-6 text-center">
              <MessageSquare className="mx-auto h-10 w-10 text-faint" />
              <p className="mt-2 text-sm font-semibold">No reviews yet</p>
              <p className="text-xs text-quiet">Be the first to review {storeName}</p>
            </Card>
          ) : (
            visibleReviews.map((review) => (
              <Card key={review.id} className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold">{review.customerName}</span>
                      {review.isVerified && (
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
                          Verified purchase
                        </span>
                      )}
                    </div>
                    <div className="mt-1 flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <Star
                          key={star}
                          className={cn(
                            "h-3.5 w-3.5",
                            star <= Math.round(review.rating / 10) ? "fill-gold text-gold" : "text-edge"
                          )}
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
                      <p className="mt-2 text-sm leading-relaxed">{review.comment}</p>
                    )}
                  </div>
                  <button
                    className="tap text-quiet transition hover:text-danger"
                    aria-label="Report review"
                  >
                    <Flag className="h-4 w-4" />
                  </button>
                </div>
              </Card>
            ))
          )}
        </div>

        {reviewCount > 2 && (
          <Link
            href={`/store/${storeSlug}/reviews`}
            className="mt-4 flex items-center gap-1 text-sm font-bold transition hover:text-(--km-primary)"
          >
            See all {reviewCount} reviews <ExternalLink className="h-3 w-3 ml-1" />
          </Link>
        )}
      </section>

      {toast && (
        <div className="fixed bottom-4 right-4 z-[70] rounded-(--radius-lg) bg-surface px-5 py-3 shadow-xl">
          <p className="text-sm font-semibold">{toast}</p>
        </div>
      )}
    </>
  );
}
