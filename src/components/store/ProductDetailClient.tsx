"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Star,
  Plus,
  Minus,
  BadgeCheck,
  Store,
  Truck,
  Clock,
  BadgePercent,
  AlertTriangle,
  FileText,
  ChevronRight,
  Check,
} from "lucide-react";
import { PhotoGallery, type GalleryPhoto } from "@/components/PhotoGallery";
import { Img } from "@/components/Img";
import { Badge, Button, Card, Field, Notice, inputCls } from "@/components/ui";
import { SaveButton } from "@/components/wishlist/SaveButton";
import { useCart } from "@/components/cart/CartContext";
import { cn, ksh, discountPct } from "@/lib/utils";

export interface DetailProduct {
  id: number;
  name: string;
  description: string;
  price: number;
  image?: string;
  stock: number;
  categoryId?: number;
  options?: Array<{ id: string; label: string; required: boolean; choices: { label: string; price: number }[] }>;
}

export interface ProductReview {
  id: number;
  customerName: string;
  rating: number; // 1-50, 45 = 4.5
  comment: string | null;
  isVerified: boolean;
  createdAt: string;
}

export function ProductDetailClient({
  product,
  deal,
  gallery,
  store,
  categoryName,
  reviews,
  ratingAvg,
  related,
  canReview,
}: {
  product: DetailProduct;
  deal: { id: number; price: number; stockLimit: number; sold: number; endsAt: string } | null;
  gallery: GalleryPhoto[];
  store: {
    id: number;
    slug: string;
    name: string;
    phone: string;
    isVerified: boolean;
    deliveryFee: number;
    minOrder: number;
    prepMinutes: number;
  };
  categoryName: string;
  reviews: ProductReview[];
  ratingAvg: number;
  related: Array<{ id: number; name: string; description?: string; price: number; image?: string; stock: number }>;
  canReview: boolean;
}) {
  const { add, setOpen, showToast } = useCart();
  const [qty, setQty] = useState(1);
  const [notes, setNotes] = useState("");
  const [sel, setSel] = useState<Record<string, string[]>>(() => {
    const init: Record<string, string[]> = {};
    for (const g of product.options ?? []) {
      init[g.id] = g.required && g.choices.length > 0 ? [g.choices[0].label] : [];
    }
    return init;
  });

  const opts = product.options ?? [];
  const extra = useMemo(() => {
    return opts.reduce((sum, g) => {
      const chosen = (sel[g.id] ?? []).filter((l) => !g.required);
      const first = g.required ? sel[g.id]?.[0] : undefined;
      let v = 0;
      for (const c of g.choices) {
        if ((first && c.label === first) || (chosen.includes(c.label) && !g.required)) v += c.price;
      }
      return sum + v;
    }, 0);
  }, [opts, sel]);

  const unitPrice = deal ? deal.price : product.price;
  const total = unitPrice + extra;
  const outOfStock = product.stock <= 0;
  const lowStock = !outOfStock && product.stock <= 5;
  const dealOff = deal ? discountPct(product.price, deal.price) : 0;
  const dealLeft = deal ? Math.max(0, deal.stockLimit - deal.sold) : 0;

  const toggleChoice = (g: { id: string; required: boolean }, label: string) =>
    setSel((prev) => {
      const cur = prev[g.id] ?? [];
      if (g.required) return { ...prev, [g.id]: [label] };
      return { ...prev, [g.id]: cur.includes(label) ? cur.filter((x) => x !== label) : [...cur, label] };
    });

  const addToCart = () => {
    if (outOfStock) return;
    const parts = opts
      .map((g) => {
        const chosen = sel[g.id] ?? [];
        if (chosen.length === 0) return null;
        if (chosen.length === 1 && g.required) return `${g.label}: ${chosen[0]}`;
        return `${g.label}: ${chosen.join(", ")}`;
      })
      .filter(Boolean) as string[];
    if (notes.trim()) parts.push(`Note: ${notes.trim()}`);
    add(
      {
        productId: product.id,
        dealId: deal?.id,
        name: product.name,
        image: product.image,
        price: total,
        options: parts.join(" · ") || undefined,
        storeId: store.id,
        storeSlug: store.slug,
        storeName: store.name,
        minOrder: store.minOrder,
      },
      qty
    );
    showToast(`Added ${product.name} to cart`);
    setOpen(true);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <Link href={`/store/${store.slug}`} className="tap inline-flex items-center gap-1.5 text-xs font-bold text-quiet transition hover:text-body">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to {store.name}
      </Link>

      <div className="mt-4 grid gap-6 lg:grid-cols-2">
        {/* gallery */}
        <div className="min-w-0">
          <PhotoGallery photos={gallery} owner={`${store.name} — ${product.name}`} />
          {gallery.length === 0 && (
            <Card className="flex h-80 items-center justify-center">
              <p className="text-sm text-quiet">No photos for this product yet.</p>
            </Card>
          )}
        </div>

        {/* details */}
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold text-quiet">
            {categoryName && <Badge tone="neutral">{categoryName}</Badge>}
            {deal && (
              <Badge tone="accent">
                <BadgePercent className="h-3 w-3" /> Deal −{dealOff}%
              </Badge>
            )}
            {store.isVerified && (
              <Badge tone="brand">
                <BadgeCheck className="h-3 w-3" /> Verified store
              </Badge>
            )}
          </div>

          <h1 className="font-display mt-2 text-2xl font-extrabold tracking-tight md:text-3xl">{product.name}</h1>

          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-quiet">
            <RatingStars score={ratingAvg} count={reviews.length} />
            <span className="h-3 w-px bg-edge" aria-hidden />
            <Link href={`/store/${store.slug}/reviews`} className="font-bold transition hover:text-body">
              Store reviews
            </Link>
            <span className="h-3 w-px bg-edge" aria-hidden />
            <SaveButton
              draft={{
                kind: "product",
                id: product.id,
                productId: product.id,
                dealId: deal?.id,
                title: product.name,
                image: product.image,
                price: unitPrice,
                subtitle: store.name,
                storeId: store.id,
                storeSlug: store.slug,
                storeName: store.name,
                minOrder: store.minOrder,
              }}
            />
          </div>

          <div className="price mt-4 flex items-baseline gap-2.5">
            <span className="text-3xl font-extrabold">{ksh(unitPrice)}</span>
            {deal && <span className="text-base text-faint line-through">{ksh(product.price)}</span>}
            {extra > 0 && <span className="text-xs font-bold text-quiet">+ options</span>}
          </div>

          <StockBanner stock={product.stock} dealLeft={dealLeft} outOfStock={outOfStock} lowStock={lowStock} />

          {product.description && (
            <div className="mt-5">
              <h2 className="text-sm font-extrabold">About this product</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-body/85">{product.description}</p>
            </div>
          )}

          {/* options */}
          {opts.length > 0 && (
            <div className="mt-5 space-y-4">
              {opts.map((g) => (
                <div key={g.id}>
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-quiet">
                    {g.label} {g.required ? <span style={{ color: "var(--km-accent)" }}>*</span> : "(optional)"}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {g.choices.map((c) => {
                      const on = (sel[g.id] ?? []).includes(c.label);
                      return (
                        <button
                          key={c.label}
                          onClick={() => toggleChoice(g, c.label)}
                          className={cn(
                            "tap rounded-full border px-3.5 py-2 text-xs font-bold transition",
                            on
                              ? "border-transparent text-white shadow-sm"
                              : "border-edge bg-surface text-body/70 hover:border-(--km-primary)/40"
                          )}
                          style={on ? { background: "var(--km-primary)" } : undefined}
                        >
                          {c.label}
                          {c.price !== 0 && (
                            <span className={cn("ml-1", on ? "text-white/80" : "text-quiet")}>
                              {c.price > 0 ? `+${c.price}` : c.price}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}

          <Field label="Special instructions (optional)" className="mt-5">
            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. less spicy, no onions, well done…"
              className="mt-1.5 w-full rounded-(--radius-sm) border border-edge bg-surface2 px-4 py-3 text-sm outline-none transition placeholder:text-faint focus:border-(--km-primary) focus:bg-surface"
            />
          </Field>

          {/* quantity + buy */}
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1 rounded-full border border-edge bg-surface p-1">
              <button
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                className="tap flex h-9 w-9 items-center justify-center rounded-full text-white disabled:opacity-40"
                style={{ background: "var(--km-primary)" }}
                disabled={qty <= 1 || outOfStock}
                aria-label="Decrease quantity"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="price w-8 text-center text-sm font-extrabold">{qty}</span>
              <button
                onClick={() => setQty((q) => Math.min(product.stock || 99, q + 1))}
                className="tap flex h-9 w-9 items-center justify-center rounded-full text-white disabled:opacity-40"
                style={{ background: "var(--km-primary)" }}
                disabled={outOfStock || qty >= (product.stock || 99)}
                aria-label="Increase quantity"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
            <Button size="lg" full onClick={addToCart} disabled={outOfStock} className="flex-1">
              {outOfStock ? "Out of stock" : `Add ${qty} to cart — ${ksh(total * qty)}`}
            </Button>
          </div>

          <div className="mt-5 grid grid-cols-3 gap-2 text-center">
            <InfoStat icon={<Truck className="h-4 w-4" />} label="Delivery fee" value={ksh(store.deliveryFee)} />
            <InfoStat icon={<Clock className="h-4 w-4" />} label="Prep time" value={`${store.prepMinutes} min`} />
            <InfoStat icon={<Store className="h-4 w-4" />} label="Store" value={store.name} href={`/store/${store.slug}`} />
          </div>
        </div>
      </div>

      {/* reviews live on the store page — link is enough here */}

      {/* related */}
      {related.length > 0 && (
        <section className="mt-12">
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="eyebrow">Keep browsing</p>
              <h2 className="font-display text-xl font-extrabold">Related products</h2>
            </div>
            <Link href={`/store/${store.slug}`} className="inline-flex items-center gap-1 text-xs font-bold transition hover:opacity-75">
              More from {store.name} <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-4">
            {related.map((r) => (
              <RelatedCard key={r.id} item={r} store={store} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function StockBanner({
  stock,
  dealLeft,
  outOfStock,
  lowStock,
}: {
  stock: number;
  dealLeft: number;
  outOfStock: boolean;
  lowStock: boolean;
}) {
  if (outOfStock) {
    return (
      <Notice icon={<AlertTriangle className="h-4 w-4" />} tone="warn" className="mt-4">
        <b>Out of stock.</b> This item is currently unavailable at this store.
      </Notice>
    );
  }
  if (lowStock || dealLeft > 0) {
    const left = dealLeft > 0 ? dealLeft : stock;
    return (
      <p className="mt-4 flex items-center gap-1.5 text-xs font-bold text-amber-700 dark:text-amber-300">
        <AlertTriangle className="h-3.5 w-3.5" /> Only {left} left in stock — order soon.
      </p>
    );
  }
  return (
    <p className="mt-4 flex items-center gap-1.5 text-xs font-bold text-quiet">
      <Check className="h-3.5 w-3.5" style={{ color: "var(--km-primary)" }} /> In stock ({stock} available)
    </p>
  );
}

function Stars({ value }: { value: number }) {
  return (
    <span className="flex items-center gap-0.5" aria-label={`${value.toFixed(1)} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((s) => (
        <Star
          key={s}
          className="h-3.5 w-3.5"
          style={{ color: value >= s ? "var(--km-accent)" : "var(--km-edge)", fill: value >= s ? "var(--km-accent)" : "none" }}
        />
      ))}
    </span>
  );
}

function RatingStars({ score, count }: { score: number; count: number }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <Stars value={score} />
      <b className="text-sm text-body">{score.toFixed(1)}</b>
      <span className="text-[11px]">({count} {count === 1 ? "review" : "reviews"})</span>
    </span>
  );
}

function RatingSummary({ score, count }: { score: number; count: number }) {
  return (
    <Card className="h-fit p-6 text-center">
      <p className="font-display text-5xl font-extrabold">{score.toFixed(1)}</p>
      <div className="mt-2 flex justify-center">
        <Stars value={score} />
      </div>
      <p className="mt-2 text-xs font-bold text-quiet">
        {count} verified {count === 1 ? "review" : "reviews"}
      </p>
    </Card>
  );
}

function InfoStat({
  icon,
  label,
  value,
  href,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  href?: string;
}) {
  const inner = (
    <>
      <span className="flex justify-center text-quiet">{icon}</span>
      <span className="mt-1 block truncate text-sm font-extrabold">{value}</span>
      <span className="block text-[10px] font-bold uppercase tracking-wider text-quiet">{label}</span>
    </>
  );
  if (href) {
    return (
      <Link href={href} className="tap rounded-(--radius-md) border border-edge bg-surface p-3 transition hover:border-(--km-primary)/40">
        {inner}
      </Link>
    );
  }
  return <div className="rounded-(--radius-md) border border-edge bg-surface p-3">{inner}</div>;
}

function RelatedCard({
  item,
  store,
}: {
  item: { id: number; name: string; description?: string; price: number; image?: string; stock: number };
  store: { id: number; slug: string; name: string; minOrder: number };
}) {
  const { add, setOpen, showToast } = useCart();
  const outOfStock = item.stock <= 0;
  return (
    <div className="group flex flex-col overflow-hidden rounded-(--radius-md) border border-edge bg-surface p-2.5 shadow-xs transition hover:shadow-md">
      <div className="relative">
        <Link href={`/store/${store.slug}/product/${item.id}`} className="block tap" aria-label={`View ${item.name}`}>
          <Img src={item.image} alt={item.name} className="h-28 rounded-(--radius-sm) md:h-32" zoom />
        </Link>
        {outOfStock ? (
          <span className="absolute bottom-2 left-2 rounded-full bg-ink/75 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-white backdrop-blur-sm">
            Out of stock
          </span>
        ) : item.stock <= 5 ? (
          <span className="absolute bottom-2 left-2 rounded-full bg-ink/75 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-white backdrop-blur-sm">
            Only {item.stock} left
          </span>
        ) : null}
      </div>
      <Link href={`/store/${store.slug}/product/${item.id}`} className="tap mt-2.5">
        <p className="truncate text-[13px] font-bold leading-tight">{item.name}</p>
      </Link>
      <p className="price mt-1 text-sm font-extrabold">{ksh(item.price)}</p>
      <div className="mt-2 flex-1" />
      <button
        disabled={outOfStock}
        onClick={() => {
          add({
            productId: item.id,
            name: item.name,
            image: item.image,
            price: item.price,
            storeId: store.id,
            storeSlug: store.slug,
            storeName: store.name,
            minOrder: store.minOrder,
          });
          showToast(`Added ${item.name} to cart`);
          setOpen(true);
        }}
        className="tap flex items-center justify-center gap-1 rounded-full py-2 text-xs font-extrabold text-white transition hover:brightness-110 disabled:bg-mist disabled:text-faint"
        style={{ background: outOfStock ? undefined : "var(--km-primary)" }}
      >
        <Plus className="h-3.5 w-3.5" /> {outOfStock ? "Out of stock" : "Add to cart"}
      </button>
    </div>
  );
}

function ReviewForm({
  productId,
  storeId,
  canReview,
}: {
  productId: number;
  storeId: number;
  canReview: boolean;
}) {
  const [starsSel, setStarsSel] = useState(5);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  if (!canReview) {
    return (
      <Card className="mt-6 p-5">
        <p className="flex items-center gap-2 text-sm font-bold">
          <FileText className="h-4 w-4 text-quiet" /> Sign in to review this product.
        </p>
      </Card>
    );
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/store/${storeId}/product/${productId}/reviews`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rating: starsSel, comment }),
      });
      const json = await res.json();
      if (!json.ok) {
        setError(json.error ?? "Could not submit your review.");
        return;
      }
      setDone(true);
    } catch {
      setError("Network problem — check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <Notice tone="brand" icon={<Check className="h-4 w-4" />} className="mt-6">
        Thanks! Your review is live. Refresh the page to see it.
      </Notice>
    );
  }

  return (
    <Card className="mt-6 p-5">
      <h3 className="font-display text-base font-extrabold">Write a review</h3>
      <form onSubmit={submit} className="mt-4 space-y-4">
        <div className="flex items-center gap-1">
          {[1, 2, 3, 4, 5].map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStarsSel(s)}
              aria-label={`${s} star${s === 1 ? "" : "s"}`}
              className="tap p-1"
            >
              <Star
                className="h-7 w-7 transition"
                style={{
                  color: starsSel >= s ? "var(--km-accent)" : "var(--km-edge)",
                  fill: starsSel >= s ? "var(--km-accent)" : "none",
                }}
              />
            </button>
          ))}
          <span className="ml-2 text-sm font-bold">{starsSel}/5</span>
        </div>
        <Field label="Your review (optional)">
          <textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            rows={3}
            placeholder="How was the quality, packaging, value for money?"
            className={cn(inputCls, "resize-none")}
          />
        </Field>
        {error && <Notice icon={<AlertTriangle className="h-4 w-4" />}>{error}</Notice>}
        <Button type="submit" size="lg" disabled={busy}>
          {busy ? "Submitting…" : "Submit review"}
        </Button>
      </form>
    </Card>
  );
}
