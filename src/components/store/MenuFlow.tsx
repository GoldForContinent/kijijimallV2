"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Plus, X, Clock } from "lucide-react";
import { useCart } from "../cart/CartContext";
import { Img } from "../Img";
import { cn, ksh } from "@/lib/utils";
import type { ProductOption } from "@/db/schema";
import type { ShopProduct, StoreBase } from "./ShopFlow";
import { Button, Field, Notice } from "../ui";
import { SaveButton } from "../wishlist/SaveButton";
import { childCategories, rootCategories, rootIdFor } from "@/lib/store-categories";

export function MenuFlow({
  store,
  categories,
  products,
}: {
  store: StoreBase;
  categories: { id: number; name: string; parentId?: number | null }[];
  products: ShopProduct[];
}) {
  const [active, setActive] = useState<ShopProduct | null>(null);
  const { showToast } = useCart();

  const groups = useMemo(() => {
    if (categories.length === 0) {
      return [{ root: { id: -1, name: "Menu" }, items: products, shelves: [] as { id: number; name: string }[], direct: products }];
    }
    return rootCategories(categories)
      .map((root) => {
        const items = products.filter((p) => rootIdFor(categories, p.categoryId) === root.id);
        const shelves = childCategories(categories, root.id).map((s) => ({ id: s.id, name: s.name }));
        const direct = items.filter((p) => !shelves.some((s) => s.id === p.categoryId));
        return { root, items, shelves, direct };
      })
      .filter((g) => g.items.length > 0);
  }, [categories, products]);

  const renderItem = (p: ShopProduct) => {
    const outOfStock = p.stock <= 0;
    const lowStock = !outOfStock && p.stock <= 5;
    return (
      <div key={p.id} className="card card-hover flex w-full items-center gap-3.5 p-2.5">
        <Link
          href={`/store/${store.slug}/product/${p.id}`}
          className="tap flex min-w-0 flex-1 items-center gap-3.5 text-left"
          aria-label={`View ${p.name}`}
        >
          <div className="relative shrink-0">
            <Img src={p.image} alt={p.name} className="h-18 w-18 rounded-(--radius-sm)" zoom />
            {(outOfStock || lowStock) && (
              <span className="absolute bottom-1 left-1 rounded-full bg-ink/75 px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wide text-white backdrop-blur-sm">
                {outOfStock ? "Out of stock" : `Only ${p.stock} left`}
              </span>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold">{p.name}</p>
            {p.description && <p className="mt-0.5 line-clamp-2 text-xs text-quiet">{p.description}</p>}
            <p className="price mt-1 text-sm font-extrabold">
              {ksh(p.deal ? p.deal.price : p.price)}
            </p>
          </div>
        </Link>
        <div className="flex shrink-0 flex-col items-center gap-2">
          <SaveButton
            size="sm"
            draft={{
              kind: "product",
              id: p.id,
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
          <button
            type="button"
            disabled={outOfStock}
            onClick={(e) => {
              e.stopPropagation();
              setActive(p);
            }}
            className="tap flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white shadow-sm transition hover:scale-105 disabled:scale-100 disabled:opacity-40"
            style={{ background: "var(--km-primary)" }}
            aria-label={outOfStock ? `${p.name} is out of stock` : `Add ${p.name} to cart`}
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  };

  return (
    <div>
      <Notice icon={<Clock className="h-4 w-4" />} tone="brand" className="mb-6">
        Order once and the kitchen calls you when it&apos;s packed. Prep is about {store.prepMinutes} minutes.
      </Notice>

      {groups.map(({ root, items, shelves, direct }) => (
        <section key={root.id} id={`category-${root.id}`} className="mb-8 scroll-mt-28">
          <div className="mb-3.5 flex items-center gap-3">
            <h3 className="font-display text-base font-extrabold">{root.name}</h3>
            <span className="h-px flex-1 bg-edge" />
            <span className="text-[11px] font-bold uppercase tracking-wider text-faint">
              {items.length} {items.length === 1 ? "dish" : "dishes"}
            </span>
          </div>

          {shelves.length === 0 ? (
            <div className="space-y-2.5">{direct.map(renderItem)}</div>
          ) : (
            <div className="space-y-5">
              {shelves.map((shelf) => {
                const shelfItems = items.filter((p) => p.categoryId === shelf.id);
                if (shelfItems.length === 0) return null;
                return (
                  <div key={shelf.id}>
                    <p className="mb-2 text-[11px] font-extrabold uppercase tracking-wider text-quiet">{shelf.name}</p>
                    <div className="space-y-2.5">{shelfItems.map(renderItem)}</div>
                  </div>
                );
              })}
              {direct.length > 0 && (
                <div>
                  <p className="mb-2 text-[11px] font-extrabold uppercase tracking-wider text-quiet">More {root.name}</p>
                  <div className="space-y-2.5">{direct.map(renderItem)}</div>
                </div>
              )}
            </div>
          )}
        </section>
      ))}

      {active && (
        <OptionSheet
          product={active}
          store={store}
          onClose={() => setActive(null)}
          onAdded={() => {
            setActive(null);
          }}
          onToast={showToast}
        />
      )}
    </div>
  );
}

function OptionSheet({
  product,
  store,
  onClose,
  onAdded,
  onToast,
}: {
  product: ShopProduct;
  store: StoreBase;
  onClose: () => void;
  onAdded: () => void;
  onToast: (m: string) => void;
}) {
  const opts = (product.options ?? []) as ProductOption[];
  const [sel, setSel] = useState<Record<string, string[]>>(() => {
    const init: Record<string, string[]> = {};
    for (const g of opts) {
      init[g.id] = g.required && g.choices.length > 0 ? [g.choices[0].label] : [];
    }
    return init;
  });
  const [notes, setNotes] = useState("");
  const { add } = useCart();

  const extra = opts.reduce((sum, g) => {
    const chosen = (sel[g.id] ?? []).filter((l) => !g.required);
    const first = g.required ? sel[g.id]?.[0] : undefined;
    let v = 0;
    for (const c of g.choices) {
      if ((first && c.label === first) || (chosen.includes(c.label) && !g.required)) v += c.price;
    }
    return sum + v;
  }, 0);

  const base = product.deal ? product.deal.price : product.price;
  const total = base + extra;

  const toggleChoice = (g: ProductOption, label: string) => {
    setSel((prev) => {
      const cur = prev[g.id] ?? [];
      if (g.required) return { ...prev, [g.id]: [label] };
      return { ...prev, [g.id]: cur.includes(label) ? cur.filter((x) => x !== label) : [...cur, label] };
    });
  };

  const confirm = () => {
    const parts = opts
      .map((g) => {
        const chosen = sel[g.id] ?? [];
        if (chosen.length === 0) return null;
        if (chosen.length === 1 && g.required) return `${g.label}: ${chosen[0]}`;
        return `${g.label}: ${chosen.join(", ")}`;
      })
      .filter(Boolean) as string[];
    if (notes.trim()) parts.push(`Note: ${notes.trim()}`);

    add({
      productId: product.id,
      dealId: product.deal?.id,
      name: product.name,
      image: product.image,
      price: total,
      options: parts.join(" · ") || undefined,
      storeId: store.id,
      storeSlug: store.slug,
      storeName: store.name,
      minOrder: store.minOrder,
    });
    onToast(`Added ${product.name} to cart`);
    onAdded();
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center md:items-center">
      <button
        aria-label="Close"
        className="absolute inset-0 bg-ink/55 backdrop-blur-[2px]"
        onClick={onClose}
      />
      <div className="anim-slide-up relative w-full max-w-md rounded-t-(--radius-lg) bg-surface p-5 shadow-2xl md:rounded-(--radius-lg)">
        <div className="flex items-start gap-3.5">
          <Img src={product.image} alt={product.name} className="h-16 w-16 shrink-0 rounded-(--radius-sm)" />
          <div className="min-w-0 flex-1 pt-0.5">
            <h4 className="font-display text-lg font-extrabold">{product.name}</h4>
            {product.description && <p className="mt-0.5 text-xs leading-relaxed text-quiet">{product.description}</p>}
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="tap flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-mist text-body/60 transition hover:text-body"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="no-scrollbar mt-5 max-h-72 space-y-5 overflow-y-auto">
          {opts.map((g) => (
            <div key={g.id}>
              <p className="mb-2 text-[11px] font-extrabold uppercase tracking-wider text-quiet">
                {g.label} {g.required ? <span style={{ color: "var(--km-accent)" }}>*</span> : "(optional)"}
              </p>
              <div className="flex flex-wrap gap-2">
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

          <Field label="Special instructions">
            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. less spicy, no onions…"
              className="mt-1.5 w-full rounded-(--radius-sm) border border-edge bg-surface2 px-4 py-3 text-sm outline-none transition placeholder:text-faint focus:border-(--km-primary) focus:bg-surface"
            />
          </Field>
        </div>

        <Button onClick={confirm} size="lg" full className="mt-5">
          <span>Add to cart</span>
          <span className="price ml-auto">{ksh(total)}</span>
        </Button>
      </div>
    </div>
  );
}
