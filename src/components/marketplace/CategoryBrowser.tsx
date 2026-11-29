"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ChevronRight, Filter, Plus, SlidersHorizontal, X } from "lucide-react";
import { PostForm } from "@/components/community/Community";
import { Button, Card, EmptyState, Notice, Toast, chipInputCls } from "@/components/ui";
import { MarketplaceListingCard, type MarketplaceListingCardData } from "./MarketplaceListingCard";
import { categoryHref } from "@/lib/marketplace-taxonomy-core";
import type { MarketplaceCategoryRow } from "@/lib/marketplace-taxonomy-core";
import { cn } from "@/lib/utils";

export interface CategoryFilters {
  q: string;
  minPrice: string;
  maxPrice: string;
  sort: "trending" | "newest" | "price-low" | "price-high";
  attributes: Record<string, string>;
}

export const EMPTY_FILTERS: CategoryFilters = {
  q: "",
  minPrice: "",
  maxPrice: "",
  sort: "trending",
  attributes: {},
};

export function CategoryBrowser({
  category,
  path,
  childCategories,
  initial,
  zoneName,
  zoneId,
  initialHasMore,
  pageSize,
}: {
  category: MarketplaceCategoryRow;
  path: MarketplaceCategoryRow[];
  childCategories: MarketplaceCategoryRow[];
  initial: MarketplaceListingCardData[];
  zoneName: string;
  zoneId: number;
  initialHasMore: boolean;
  pageSize: number;
}) {
  const [listings, setListings] = useState(initial);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [filters, setCategoryFilters] = useState<CategoryFilters>(EMPTY_FILTERS);
  const [showForm, setShowForm] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);

  const flash = useCallback((message: string) => {
    setToast(message);
    setTimeout(() => setToast(null), 2600);
  }, []);

  const queryFor = useCallback(
    (nextPage: number, activeCategoryFilters: CategoryFilters = filters) => {
      const qs = new URLSearchParams({
        categoryId: String(category.id),
        kind: category.kind,
        zoneId: String(zoneId),
        page: String(nextPage),
        limit: String(pageSize),
        sort: activeCategoryFilters.sort,
      });
      if (activeCategoryFilters.q.trim()) qs.set("q", activeCategoryFilters.q.trim());
      if (activeCategoryFilters.minPrice.trim()) qs.set("minPrice", activeCategoryFilters.minPrice.trim());
      if (activeCategoryFilters.maxPrice.trim()) qs.set("maxPrice", activeCategoryFilters.maxPrice.trim());
      for (const [key, value] of Object.entries(activeCategoryFilters.attributes)) {
        if (value.trim()) qs.set(`attr_${key}`, value.trim());
      }
      return qs;
    },
    [category.id, category.kind, filters, pageSize, zoneId],
  );

  const load = useCallback(
    async (nextPage: number, replace: boolean, overrideCategoryFilters?: CategoryFilters) => {
      if (loading) return;
      setLoading(true);
      try {
        const res = await fetch(`/api/listings?${queryFor(nextPage, overrideCategoryFilters).toString()}`, {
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
        /* keep the current list so the shopper can retry */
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

  const updateFilter = <K extends keyof CategoryFilters>(key: K, value: CategoryFilters[K]) => {
    setCategoryFilters((prev) => ({ ...prev, [key]: value }));
  };

  const updateAttribute = (key: string, value: string) => {
    setCategoryFilters((prev) => ({
      ...prev,
      attributes: { ...prev.attributes, [key]: value },
    }));
  };

  const activeCategoryFilters = useMemo(
    () =>
      Boolean(
        filters.q.trim() ||
          filters.minPrice.trim() ||
          filters.maxPrice.trim() ||
          Object.values(filters.attributes).some((value) => value.trim())
      ),
    [filters],
  );

  return (
    <div className="mx-auto max-w-6xl px-4 pb-8">
      <nav aria-label="Breadcrumb" className="mt-5 flex flex-wrap items-center gap-1 text-[11px] font-bold text-quiet">
        <Link href="/marketplace" className="tap hover:text-body">
          Marketplace
        </Link>
        {path.map((item, index) => {
          const href = categoryHref(path.slice(0, index + 1).map((entry) => entry.slug));
          const last = index === path.length - 1;
          return (
            <span key={item.id} className="flex items-center gap-1">
              <ChevronRight className="h-3 w-3" />
              {last ? (
                <span className="text-body">{item.name}</span>
              ) : (
                <Link href={href} className="tap hover:text-body">
                  {item.name}
                </Link>
              )}
            </span>
          );
        })}
      </nav>

      <div className="mt-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">{zoneName} · {category.kind === "service" ? "Services" : "Marketplace"}</p>
          <h1 className="font-display text-2xl font-extrabold tracking-tight">{category.name}</h1>
          {category.description && <p className="mt-1 max-w-2xl text-sm text-quiet">{category.description}</p>}
        </div>
        <Button onClick={() => setShowForm((open) => !open)} variant={showForm ? "outline" : "primary"}>
          {showForm ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          {showForm ? "Close" : category.kind === "service" ? "Offer a service" : "Post here"}
        </Button>
      </div>

      {childCategories.length > 0 && (
        <section className="mt-6" aria-labelledby="subcategories-heading">
          <h2 id="subcategories-heading" className="font-display text-base font-extrabold">
            Choose a category
          </h2>
          <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
            {childCategories.map((child) => (
              <Link
                key={child.id}
                href={categoryHref([...path.map((item) => item.slug), child.slug])}
                className="tap flex items-center justify-between gap-2 rounded-(--radius-md) border border-edge bg-surface/70 p-3 transition hover:border-(--km-primary)/40 hover:bg-surface"
              >
                <span className="min-w-0 truncate text-[13px] font-extrabold">{child.name}</span>
                <ChevronRight className="h-3.5 w-3.5 shrink-0 text-quiet" />
              </Link>
            ))}
          </div>
        </section>
      )}

      {showForm && (
        <PostForm
          defaultCategoryId={category.id}
          onPosted={(listing) => {
            setListings((prev) => [listing, ...prev]);
            setShowForm(false);
            flash("Your post is live on PataKaribu");
          }}
        />
      )}

      <Notice icon={<Filter className="h-4 w-4" />} className="mt-6">
        Boosted posts appear first, followed by the most liked and newest posts. Prices and contact
        details come directly from the poster.
      </Notice>

      <Card className="mt-4 p-2.5">
        <div className="flex items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-1.5 text-xs font-extrabold">
            <SlidersHorizontal className="h-3.5 w-3.5" /> Refine results
          </div>
          {activeCategoryFilters && (
            <button
              type="button"
              className="tap text-[11px] font-bold text-quiet hover:text-body"
              onClick={() => {
                setCategoryFilters(EMPTY_FILTERS);
                void load(1, true, EMPTY_FILTERS);
              }}
            >
              Clear
            </button>
          )}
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
            onChange={(event) => updateFilter("q", event.target.value)}
            placeholder="Search posts"
            aria-label="Search posts"
            className={cn(chipInputCls, "w-40")}
          />
          <div className="flex shrink-0 items-center gap-1.5">
            <input
              value={filters.minPrice}
              onChange={(event) => updateFilter("minPrice", event.target.value)}
              inputMode="numeric"
              placeholder="Min"
              aria-label="Minimum price"
              className={cn(chipInputCls, "w-20")}
            />
            <span className="text-xs font-bold text-quiet">-</span>
            <input
              value={filters.maxPrice}
              onChange={(event) => updateFilter("maxPrice", event.target.value)}
              inputMode="numeric"
              placeholder="Max"
              aria-label="Maximum price"
              className={cn(chipInputCls, "w-20")}
            />
          </div>
          <select
            value={filters.sort}
            onChange={(event) => {
              const next = { ...filters, sort: event.target.value as CategoryFilters["sort"] };
              setCategoryFilters(next);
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

          {category.attributes.map((attribute) => (
            <input
              key={attribute}
              value={filters.attributes[attribute] ?? ""}
              onChange={(event) => updateAttribute(attribute, event.target.value)}
              placeholder={attribute}
              aria-label={attribute}
              className={cn(chipInputCls, "w-32")}
            />
          ))}

          <Button type="submit" size="sm" className="shrink-0">
            Apply
          </Button>
        </form>
      </Card>

      <div className="mt-5 flex items-center justify-between gap-3">
        <h2 className="font-display text-base font-extrabold">
          {activeCategoryFilters ? "Matching posts" : "Trending posts"}
        </h2>
        <span className="text-[11px] font-bold text-quiet">{listings.length} shown</span>
      </div>

      {listings.length === 0 ? (
        <EmptyState
          className="mt-3"
          title="No posts here yet"
          sub="Be the first to post in this category, or clear the filters to see more."
        />
      ) : (
        <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {listings.map((listing) => (
            <MarketplaceListingCard
              key={listing.id}
              listing={listing}
              onMessage={(message) => flash(message)}
            />
          ))}
        </div>
      )}

      <div ref={sentinelRef} aria-hidden />
      {loading && <p className={cn("mt-4 text-center text-xs font-bold text-quiet")}>Loading posts…</p>}
      {hasMore && !loading && (
        <div className="mt-4 text-center">
          <Button variant="outline" onClick={() => void load(page + 1, false)}>
            Load more
          </Button>
        </div>
      )}

      {toast && <Toast>{toast}</Toast>}
    </div>
  );
}
