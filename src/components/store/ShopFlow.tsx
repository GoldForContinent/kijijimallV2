"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Plus, Minus, Search, Flame, PackageOpen } from "lucide-react";
import { useCart } from "../cart/CartContext";
import { Img } from "../Img";
import { ksh, discountPct } from "@/lib/utils";
import { Chip, EmptyState, OverlayBadge } from "../ui";
import { SaveButton } from "../wishlist/SaveButton";

const detailHref = (storeSlug: string, id: number) => `/store/${storeSlug}/product/${id}`;

export interface ShopProduct {
  id: number;
  name: string;
  description?: string;
  price: number;
  image?: string;
  stock: number;
  categoryId?: number;
  deal?: { id: number; price: number; stockLimit: number; sold: number };
  options?: Array<{ id: string; label: string; required: boolean; choices: { label: string; price: number }[] }>;
}

export interface StoreBase {
  id: number;
  slug: string;
  name: string;
  flowType: string;
  minOrder: number;
  prepMinutes?: number;
  phone?: string;
}

export function ShopFlow({
  store,
  categories,
  products,
}: {
  store: StoreBase;
  categories: { id: number; name: string }[];
  products: ShopProduct[];
}) {
  const [cat, setCat] = useState<number | "all">("all");
  const [q, setQ] = useState("");
  const { add, lines, setQty } = useCart();

  const visible = useMemo(() => {
    let list = products;
    if (cat !== "all") list = list.filter((p) => p.categoryId === cat);
    if (q.trim()) list = list.filter((p) => p.name.toLowerCase().includes(q.trim().toLowerCase()));
    return list;
  }, [products, cat, q]);

  const lineFor = (p: ShopProduct) =>
    lines.find((l) => l.productId === p.id && (l.dealId ?? 0) === (p.deal?.id ?? 0));

  const addOne = (p: ShopProduct) =>
    add({
      productId: p.id,
      dealId: p.deal?.id,
      name: p.name,
      image: p.image,
      price: p.deal ? p.deal.price : p.price,
      storeId: store.id,
      storeSlug: store.slug,
      storeName: store.name,
      minOrder: store.minOrder,
    });

  // Group products by category for section navigation
  const productsByCategory = useMemo(() => {
    const grouped: Record<number, ShopProduct[]> = {};
    categories.forEach((c) => {
      grouped[c.id] = products.filter((p) => p.categoryId === c.id);
    });
    return grouped;
  }, [products, categories]);

  const shouldShowCategories = cat === "all" && !q.trim();

  return (
    <div>
      <div className="no-scrollbar -mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-4">
        <Chip active={cat === "all"} onClick={() => setCat("all")}>
          All items
        </Chip>
        {categories.map((c) => (
          <Chip key={c.id} active={cat === c.id} onClick={() => setCat(c.id)}>
            {c.name}
          </Chip>
        ))}
      </div>

      <div className="group relative mb-5 max-w-sm">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-faint transition group-focus-within:text-(--km-primary)" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={`Search in ${store.name}…`}
          className="w-full rounded-full border border-edge bg-surface py-2.5 pl-10 pr-4 text-sm outline-none transition placeholder:text-faint focus:border-(--km-primary)/50"
          aria-label="Search within store"
        />
      </div>

      {visible.length === 0 ? (
        <EmptyState
          icon={<PackageOpen className="h-6 w-6" />}
          title="Nothing matches that"
          sub="Try another category, or clear the search to see everything in this store."
        />
      ) : shouldShowCategories ? (
        // Show categories as sections when viewing all
        <div className="space-y-8">
          {categories.map((category) => {
            const categoryProducts = productsByCategory[category.id] || [];
            if (categoryProducts.length === 0) return null;

            return (
              <section key={category.id} id={`category-${category.id}`}>
                <h3 className="font-display text-lg font-extrabold">{category.name}</h3>
                <div className="mt-4 grid grid-cols-2 gap-3.5 md:grid-cols-3 lg:grid-cols-4">
                  {categoryProducts.map((p) => (
                    <ProductCard key={p.id} product={p} store={store} lineFor={lineFor} addOne={addOne} setQty={setQty} />
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      ) : (
        // Show filtered products in grid
        <div className="grid grid-cols-2 gap-3.5 md:grid-cols-3 lg:grid-cols-4">
          {visible.map((p) => (
            <ProductCard key={p.id} product={p} store={store} lineFor={lineFor} addOne={addOne} setQty={setQty} />
          ))}
        </div>
      )}
    </div>
  );
}

function ProductCard({
  product: p,
  store,
  lineFor,
  addOne,
  setQty,
}: {
  product: ShopProduct;
  store: StoreBase;
  lineFor: (p: ShopProduct) => any;
  addOne: (p: ShopProduct) => void;
  setQty: (key: string, qty: number) => void;
}) {
  const line = lineFor(p);
  const dealOff = p.deal ? discountPct(p.price, p.deal.price) : 0;
  const outOfStock = p.stock <= 0;

  return (
    <div className="anim-fade-up group flex flex-col overflow-hidden rounded-(--radius-md) border border-edge bg-surface p-2.5 shadow-xs transition hover:shadow-md">
      <div className="relative">
        <Link href={detailHref(store.slug, p.id)} className="block tap" aria-label={`View ${p.name}`}>
          <Img src={p.image} alt={p.name} className="h-32 rounded-(--radius-sm) md:h-36" zoom />
        </Link>
        {p.deal && (
          <span className="absolute left-2 top-2 flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[11px] font-extrabold text-white shadow-sm" style={{ background: "var(--km-accent)" }}>
            <Flame className="h-3 w-3" /> −{dealOff}%
          </span>
        )}
        {outOfStock ? (
          <span className="absolute bottom-2 left-2">
            <OverlayBadge tone="ink">Out of stock</OverlayBadge>
          </span>
        ) : p.stock <= 5 ? (
          <span className="absolute bottom-2 left-2">
            <OverlayBadge tone="ink">Only {p.stock} left</OverlayBadge>
          </span>
        ) : null}
        <div className="absolute right-2 top-2">
          <SaveButton
            overlay
            size="sm"
            draft={{
              kind: "product",
              id: p.id,
              productId: p.id,
              dealId: p.deal?.id,
              title: p.name,
              image: p.image,
              price: p.deal ? p.deal.price : p.price,
              subtitle: store.name,
              storeId: store.id,
              storeSlug: store.slug,
              storeName: store.name,
              minOrder: store.minOrder,
            }}
          />
        </div>
      </div>
      <Link href={detailHref(store.slug, p.id)} className="tap mt-2.5">
        <p className="text-[13px] font-bold leading-tight">{p.name}</p>
      </Link>
      {p.description && <p className="mt-0.5 line-clamp-1 text-[11px] text-quiet">{p.description}</p>}
      <div className="mt-1 flex items-baseline gap-1.5">
        <span className="price text-sm font-extrabold">
          {ksh(p.deal ? p.deal.price : p.price)}
        </span>
        {p.deal && <span className="price text-[11px] text-faint line-through">{ksh(p.price)}</span>}
      </div>
      <div className="mt-2 flex-1" />
      {line ? (
        <div className="flex items-center justify-between gap-2 rounded-full bg-mist p-1">
          <button
            onClick={() => setQty(line.key, line.qty - 1)}
            className="tap flex h-7 w-7 items-center justify-center rounded-full text-white shadow-xs"
            style={{ background: "var(--km-primary)" }}
            aria-label={`Remove one ${p.name}`}
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <span className="price text-xs font-extrabold">{line.qty} in cart</span>
          <button
            onClick={() => addOne(p)}
            className="tap flex h-7 w-7 items-center justify-center rounded-full text-white shadow-xs"
            style={{ background: "var(--km-primary)" }}
            aria-label={`Add one ${p.name}`}
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : outOfStock ? (
        <button
          disabled
          className="tap flex items-center justify-center gap-1 rounded-full bg-mist py-2.5 text-xs font-extrabold text-faint"
        >
          Out of stock
        </button>
      ) : (
        <button
          onClick={() => addOne(p)}
          className="tap flex items-center justify-center gap-1 rounded-full py-2.5 text-xs font-extrabold text-white transition hover:brightness-110"
          style={{ background: "var(--km-primary)" }}
        >
          <Plus className="h-3.5 w-3.5" /> Add to cart
        </button>
      )}
    </div>
  );
}
