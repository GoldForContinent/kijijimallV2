"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Plus, Minus, Search, Flame, PackageOpen, ChevronRight } from "lucide-react";
import { useCart } from "../cart/CartContext";
import { Img } from "../Img";
import { ksh, discountPct } from "@/lib/utils";
import { Chip, EmptyState, OverlayBadge } from "../ui";
import { SaveButton } from "../wishlist/SaveButton";
import { childCategories, rootCategories, rootIdFor } from "@/lib/store-categories";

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
  categories: { id: number; name: string; parentId?: number | null }[];
  products: ShopProduct[];
}) {
  const [cat, setCat] = useState<number | "all">("all");
  const [sub, setSub] = useState<number | "all">("all");
  const [q, setQ] = useState("");
  const { add, lines, setQty } = useCart();

  const roots = useMemo(() => rootCategories(categories), [categories]);
  const activeRoot = typeof cat === "number" ? roots.find((r) => r.id === cat) : undefined;
  const shelves = activeRoot ? childCategories(categories, activeRoot.id) : [];
  const searching = q.trim().length > 0;

  const visible = useMemo(() => {
    let list = products;
    if (searching) {
      list = list.filter((p) => p.name.toLowerCase().includes(q.trim().toLowerCase()));
    } else if (cat !== "all") {
      list = list.filter((p) => rootIdFor(categories, p.categoryId) === cat);
      if (sub !== "all") list = list.filter((p) => p.categoryId === sub);
    }
    return list;
  }, [products, categories, cat, sub, q, searching]);

  const productsInRoot = (rootId: number) =>
    products.filter((p) => rootIdFor(categories, p.categoryId) === rootId);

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

  const shouldShowCategories = cat === "all" && !searching;
  const uncategorised = products.filter((p) => rootIdFor(categories, p.categoryId) === null);

  const grid = (items: ShopProduct[]) => (
    <div className="mt-4 grid grid-cols-2 gap-3.5 md:grid-cols-3 lg:grid-cols-4">
      {items.map((p) => (
        <ProductCard key={p.id} product={p} store={store} lineFor={lineFor} addOne={addOne} setQty={setQty} />
      ))}
    </div>
  );

  return (
    <div>
      <div className="no-scrollbar -mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-3">
        <Chip
          active={cat === "all" && sub === "all"}
          onClick={() => {
            setCat("all");
            setSub("all");
          }}
        >
          All items
        </Chip>
        {roots.map((c) => (
          <Chip
            key={c.id}
            active={cat === c.id}
            onClick={() => {
              setCat(c.id);
              setSub("all");
            }}
          >
            {c.name}
          </Chip>
        ))}
      </div>

      {/* Shelves inside the selected aisle. A shop without shelves never sees this row. */}
      {activeRoot && shelves.length > 0 && !searching && (
        <div className="no-scrollbar -mx-4 mb-3 flex items-center gap-2 overflow-x-auto border-y border-edge/70 bg-surface2/60 px-4 py-2.5">
          <button
            type="button"
            onClick={() => setSub("all")}
            className={`tap shrink-0 rounded-full px-3.5 py-1.5 text-[11px] font-extrabold transition ${
              sub === "all" ? "text-white" : "text-body/70 hover:bg-mist"
            }`}
            style={sub === "all" ? { background: "var(--km-primary)" } : undefined}
          >
            All {activeRoot.name}
          </button>
          {shelves.map((shelf) => (
            <button
              key={shelf.id}
              type="button"
              onClick={() => setSub(shelf.id)}
              className={`tap shrink-0 rounded-full px-3.5 py-1.5 text-[11px] font-extrabold transition ${
                sub === shelf.id ? "text-white" : "text-body/70 hover:bg-mist"
              }`}
              style={sub === shelf.id ? { background: "var(--km-primary)" } : undefined}
            >
              {shelf.name}
            </button>
          ))}
        </div>
      )}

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
        <div className="space-y-9">
          {roots.map((root) => {
            const items = productsInRoot(root.id);
            if (items.length === 0) return null;
            const rootShelves = childCategories(categories, root.id);
            const directItems = items.filter((p) => p.categoryId === root.id || !rootShelves.some((s) => s.id === p.categoryId));

            return (
              <section key={root.id} id={`category-${root.id}`} className="scroll-mt-28">
                <div className="flex items-center gap-2.5">
                  <h3 className="font-display text-lg font-extrabold">{root.name}</h3>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-faint">
                    {items.length} item{items.length === 1 ? "" : "s"}
                  </span>
                  {rootShelves.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setCat(root.id)}
                      className="tap ml-auto flex items-center gap-0.5 text-[11px] font-extrabold text-quiet transition hover:text-body"
                    >
                      Browse shelves <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                {rootShelves.length === 0 ? (
                  grid(items)
                ) : (
                  <div className="mt-2 space-y-5">
                    {rootShelves.map((shelf) => {
                      const shelfItems = items.filter((p) => p.categoryId === shelf.id);
                      if (shelfItems.length === 0) return null;
                      return (
                        <div key={shelf.id}>
                          <div className="flex items-center gap-2 border-b border-edge/70 pb-1.5">
                            <p className="text-xs font-extrabold uppercase tracking-wider text-quiet">{shelf.name}</p>
                            <span className="text-[10px] font-bold text-faint">{shelfItems.length}</span>
                          </div>
                          {grid(shelfItems)}
                        </div>
                      );
                    })}
                    {directItems.length > 0 && (
                      <div>
                        {rootShelves.length > 0 && (
                          <div className="flex items-center gap-2 border-b border-edge/70 pb-1.5">
                            <p className="text-xs font-extrabold uppercase tracking-wider text-quiet">More in {root.name}</p>
                          </div>
                        )}
                        {grid(directItems)}
                      </div>
                    )}
                  </div>
                )}
              </section>
            );
          })}

          {uncategorised.length > 0 && (
            <section>
              <div className="flex items-center gap-2 border-b border-edge/70 pb-1.5">
                <h3 className="font-display text-lg font-extrabold">More items</h3>
              </div>
              {grid(uncategorised)}
            </section>
          )}
        </div>
      ) : (
        <div>
          {activeRoot && !searching && (
            <div className="flex flex-wrap items-baseline gap-2">
              <h3 className="font-display text-lg font-extrabold">
                {sub === "all" ? activeRoot.name : shelves.find((s) => s.id === sub)?.name ?? activeRoot.name}
              </h3>
              <span className="text-[11px] font-bold uppercase tracking-wider text-faint">
                {visible.length} item{visible.length === 1 ? "" : "s"}
              </span>
            </div>
          )}
          {grid(visible)}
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
