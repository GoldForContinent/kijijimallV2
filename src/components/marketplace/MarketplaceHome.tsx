"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Filter, Flame, MapPin, Plus, ShieldCheck, SlidersHorizontal, Sparkles, X } from "lucide-react";
import { PostForm } from "@/components/community/Community";
import { Button, Card, EmptyState, Toast, chipInputCls } from "@/components/ui";
import { PageHero } from "@/components/PageHero";
import { CategoryGrid } from "./CategoryGrid";
import { MarketplaceListingCard, type MarketplaceListingCardData } from "./MarketplaceListingCard";
import type { MarketplaceCategoryRow } from "@/lib/marketplace-taxonomy-core";
import { cn } from "@/lib/utils";

type Sort = "trending" | "newest" | "price-low" | "price-high";

export function MarketplaceHome({
  categories,
  initial,
  initialHasMore,
  zoneName,
  zoneId,
  pageSize,
}: {
  categories: MarketplaceCategoryRow[];
  initial: MarketplaceListingCardData[];
  initialHasMore: boolean;
  zoneName: string;
  zoneId: number;
  pageSize: number;
}) {
  const [listings, setListings] = useState(initial);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [filters, setFilters] = useState({
    q: "",
    minPrice: "",
    maxPrice: "",
    sort: "trending" as Sort,
    condition: "",
  });
  const sentinelRef = useRef<HTMLDivElement>(null);

  const flash = useCallback((message: string) => {
    setToast(message);
    setTimeout(() => setToast(null), 2600);
  }, []);

  const queryFor = useCallback(
    (nextPage: number, active = filters) => {
      const qs = new URLSearchParams({
        zoneId: String(zoneId),
        kind: "item",
        page: String(nextPage),
        limit: String(pageSize),
        sort: active.sort,
      });
      if (active.q.trim()) qs.set("q", active.q.trim());
      if (active.minPrice.trim()) qs.set("minPrice", active.minPrice.trim());
      if (active.maxPrice.trim()) qs.set("maxPrice", active.maxPrice.trim());
      if (active.condition.trim()) qs.set("condition", active.condition.trim());
      return qs;
    },
    [filters, pageSize, zoneId],
  );

  const load = useCallback(
    async (nextPage: number, replace: boolean, override?: typeof filters) => {
      if (loading) return;
      setLoading(true);
      try {
        const res = await fetch(`/api/listings?${queryFor(nextPage, override).toString()}`, {
          cache: "no-store",
        });
        const json = await res.json();
        if (!json.ok || !Array.isArray(json.data)) return;
        const rows = json.data as MarketplaceListingCardData[];
        setListings((prev) => {
          if (replace) return rows;
          const ids = new Set(prev.map((item) => item.id));
          return [...prev, ...rows.filter((item) => !ids.has(item.id))];
        });
        setPage(nextPage);
        setHasMore(Boolean(json.hasMore));
      } catch {
        /* keep current results so a shopper can retry */
      } finally {
        setLoading(false);
      }
    },
    [loading, queryFor],
  );

  useEffect(() => {
    if (!hasMore) return;
    const el = sentinelRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) void load(page + 1, false);
      },
      { rootMargin: "400px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasMore, load, page]);

  const roots = useMemo(() => categories.filter((item) => item.parentId === null), [categories]);
  const update = <K extends keyof typeof filters>(key: K, value: (typeof filters)[K]) =>
    setFilters((prev) => ({ ...prev, [key]: value }));

  return (
    <div className="mx-auto max-w-6xl px-4 pb-10">
      <PageHero
        className="mt-4"
        eyebrow={`${zoneName} marketplace`}
        icon={<Sparkles className="h-3 w-3" />}
        title="Buy and sell with neighbours"
        sub="Fresh finds, fair prices and direct deals from people and shops around you. Every post is posted by someone in your area."
        meta={[
          { icon: <MapPin className="h-3.5 w-3.5" />, label: zoneName },
          { icon: <Flame className="h-3.5 w-3.5" />, label: "Boosted posts first" },
          { icon: <ShieldCheck className="h-3.5 w-3.5" />, label: "Deal direct" },
        ]}
        action={
          <Button
            variant={showForm ? "outline" : "accent"}
            onClick={() => setShowForm((value) => !value)}
          >
            {showForm ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            {showForm ? "Close" : "Post an item"}
          </Button>
        }
      />

      <section className="mt-5" aria-labelledby="marketplace-main-categories">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="eyebrow">Browse everything</p>
            <h2 id="marketplace-main-categories" className="font-display text-lg font-extrabold md:text-xl">
              All categories
            </h2>
          </div>
          <span className="pb-1 text-[11px] font-bold text-quiet">
            {roots.length} categories
          </span>
        </div>
        <CategoryGrid categories={roots} className="mt-3" />
      </section>

      <div className="mt-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">{zoneName} marketplace</p>
          <h2 className="font-display text-2xl font-extrabold tracking-tight">Trending posts</h2>
          <p className="mt-1 text-sm text-quiet">
            Boosted posts first, then the most liked and newest posts in your zone.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant={showFilters ? "primary" : "outline"} onClick={() => setShowFilters((v) => !v)}>
            {showFilters ? <X className="h-4 w-4" /> : <Filter className="h-4 w-4" />}
            Filters
          </Button>
        </div>
      </div>

      {showForm && (
        <PostForm
          onPosted={(listing) => {
            setListings((prev) => [listing, ...prev]);
            setShowForm(false);
            flash("Your post is live on PataKaribu");
          }}
        />
      )}

      {showFilters && (
        <Card className="mt-4 p-2.5">
          <div className="flex items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-1.5 text-xs font-extrabold">
              <SlidersHorizontal className="h-3.5 w-3.5" /> Refine results
            </div>
            <button
              type="button"
              className="tap text-[11px] font-bold text-quiet hover:text-body"
              onClick={() => {
                const next = { q: "", minPrice: "", maxPrice: "", sort: "trending" as Sort, condition: "" };
                setFilters(next);
                void load(1, true, next);
              }}
            >
              Clear
            </button>
          </div>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void load(1, true);
            }}
            className="no-scrollbar -mx-2.5 mt-2 flex gap-2 overflow-x-auto px-2.5 pb-1"
          >
            <input
              value={filters.q}
              onChange={(e) => update("q", e.target.value)}
              placeholder="Search posts"
              aria-label="Search posts"
              className={cn(chipInputCls, "w-40")}
            />
            <div className="flex shrink-0 items-center gap-1.5">
              <input
                value={filters.minPrice}
                onChange={(e) => update("minPrice", e.target.value)}
                inputMode="numeric"
                placeholder="Min"
                aria-label="Minimum price"
                className={cn(chipInputCls, "w-20")}
              />
              <span className="text-xs font-bold text-quiet">-</span>
              <input
                value={filters.maxPrice}
                onChange={(e) => update("maxPrice", e.target.value)}
                inputMode="numeric"
                placeholder="Max"
                aria-label="Maximum price"
                className={cn(chipInputCls, "w-20")}
              />
            </div>
            <select
              value={filters.condition}
              onChange={(e) => update("condition", e.target.value)}
              className={cn(chipInputCls, "w-36")}
              aria-label="Condition"
            >
              <option value="">Any condition</option>
              <option>New</option>
              <option>Like new</option>
              <option>Used</option>
            </select>
            <select
              value={filters.sort}
              onChange={(event) => {
                const next = { ...filters, sort: event.target.value as Sort };
                setFilters(next);
                void load(1, true, next);
              }}
              className={cn(chipInputCls, "w-40")}
              aria-label="Sort posts"
            >
              <option value="trending">Recommended first</option>
              <option value="newest">Newest first</option>
              <option value="price-low">Lowest price first</option>
              <option value="price-high">Highest price first</option>
            </select>
            <Button type="submit" size="sm" className="shrink-0">
              <Flame className="h-3.5 w-3.5" /> Apply
            </Button>
          </form>
        </Card>
      )}

      {listings.length === 0 ? (
        <EmptyState className="mt-6" title="No posts here yet" sub="Be the first to post in your zone." />
      ) : (
        <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {listings.map((listing) => (
            <MarketplaceListingCard key={listing.id} listing={listing} onMessage={(m) => flash(m)} />
          ))}
        </div>
      )}

      <div ref={sentinelRef} aria-hidden />
      {loading && <p className={cn("mt-4 text-center text-xs font-bold text-quiet")}>Loading posts…</p>}
      {hasMore && !loading && (
        <div className="mt-4 text-center">
          <Button variant="outline" onClick={() => void load(page + 1, false)}>Load more</Button>
        </div>
      )}
      {toast && <Toast>{toast}</Toast>}
    </div>
  );
}
