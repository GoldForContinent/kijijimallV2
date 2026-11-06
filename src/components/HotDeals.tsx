"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Flame, Timer, Plus, ArrowRight, ChevronDown } from "lucide-react";
import { useCart } from "./cart/CartContext";
import { SaveButton } from "./wishlist/SaveButton";
import { ksh, discountPct } from "@/lib/utils";
import { Img } from "./Img";

export interface DealItem {
  id: number;
  productId: number;
  price: number;
  originalPrice: number;
  name: string;
  image?: string;
  stockLimit: number;
  sold: number;
  endsAt: string;
  storeId: number;
  storeSlug: string;
  storeName: string;
  minOrder: number;
}

function Countdown({ endsAt }: { endsAt: string }) {
  const [left, setLeft] = useState(() => new Date(endsAt).getTime() - Date.now());
  useEffect(() => {
    const t = setInterval(() => setLeft(new Date(endsAt).getTime() - Date.now()), 1000);
    return () => clearInterval(t);
  }, [endsAt]);
  const s = Math.max(0, Math.floor(left / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return (
    <span className="price font-bold">
      {h > 0 && `${h}h `}
      {String(m).padStart(2, "0")}:{String(sec).padStart(2, "0")}
    </span>
  );
}

/* How many stores show before "Show more deals" — keeps the homepage short. */
const VISIBLE_STORES = 2;
/* Products shown per store until that store's own "show more". */
const VISIBLE_PER_STORE = 4;

export function HotDeals({ deals, zoneName }: { deals: DealItem[]; zoneName: string }) {
  const { add } = useCart();
  const [expanded, setExpanded] = useState(false);
  const [openStores, setOpenStores] = useState<Record<string, boolean>>({});

  const byStore = useMemo(() => {
    const acc: Record<string, { name: string; slug: string; items: DealItem[] }> = {};
    for (const d of deals) {
      if (!acc[d.storeId]) acc[d.storeId] = { name: d.storeName, slug: d.storeSlug, items: [] };
      acc[d.storeId].items.push(d);
    }
    return acc;
  }, [deals]);

  const allGroups = Object.values(byStore);
  const groups = expanded ? allGroups : allGroups.slice(0, VISIBLE_STORES);
  const hidden = Math.max(0, allGroups.length - VISIBLE_STORES);

  if (deals.length === 0) return null;

  return (
    <div className="relative overflow-hidden rounded-(--radius-xl) bg-ink px-5 py-7 text-white md:px-8 md:py-9">
      {/* warm glow instead of a loud gradient border */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(70% 100% at 0% 0%, color-mix(in srgb, var(--km-accent) 38%, transparent), transparent 55%), radial-gradient(60% 90% at 100% 100%, color-mix(in srgb, var(--km-accent) 16%, transparent), transparent 50%)",
        }}
      />

      <div className="relative">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="eyebrow mb-2 flex items-center gap-1.5 text-white/70">
              <Flame className="h-3.5 w-3.5" style={{ color: "var(--km-accent)" }} />
              Ends soon · {deals.length} live
            </p>
            <h3 className="font-display text-2xl font-extrabold tracking-tight md:text-3xl">
              Hot deals in {zoneName}
            </h3>
          </div>
          <span className="rounded-full bg-white/10 px-3 py-1.5 text-[11px] font-bold text-white/65 ring-1 ring-inset ring-white/10">
            Limited stock · auto-expires
          </span>
        </div>

        {groups.map((group) => {
          const isOpen = openStores[group.name] ?? false;
          const shown = isOpen ? group.items : group.items.slice(0, VISIBLE_PER_STORE);
          const more = group.items.length - shown.length;
          return (
            <div key={group.name} className="mt-7">
              <div className="mb-3.5 flex items-center justify-between gap-3">
                <p className="flex items-center gap-2 text-sm font-bold text-white/85">
                  <span
                    className="flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-extrabold text-ink"
                    style={{ background: "var(--km-accent)" }}
                  >
                    {group.name.charAt(0)}
                  </span>
                  at {group.name}
                </p>
                <Link
                  href={`/store/${group.slug}`}
                  className="group flex items-center gap-1 text-xs font-bold text-white/60 transition hover:text-white"
                >
                  Shop more
                  <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
                </Link>
              </div>

              <div className="grid grid-cols-2 gap-3.5 md:grid-cols-4">
                {shown.map((d) => {
                  const left = Math.max(0, d.stockLimit - d.sold);
                  const low = left <= 6;
                  return (
                    <div
                      key={d.id}
                      className="anim-fade-up group flex flex-col overflow-hidden rounded-(--radius-md) bg-surface p-2.5 text-body shadow-lg"
                    >
                      <div className="relative">
                        <Img src={d.image} alt={d.name} className="h-28 rounded-(--radius-sm) md:h-32" zoom />
                        <span
                          className="absolute left-2 top-2 rounded-full px-2 py-0.5 text-[11px] font-extrabold text-white shadow-sm"
                          style={{ background: "var(--km-accent)" }}
                        >
                          −{discountPct(d.originalPrice, d.price)}%
                        </span>
                        <div className="absolute right-2 top-2">
                          <SaveButton
                            overlay
                            size="sm"
                            draft={{
                              kind: "deal",
                              id: d.id,
                              dealId: d.id,
                              productId: d.productId,
                              title: d.name,
                              image: d.image,
                              price: d.price,
                              subtitle: d.storeName,
                              storeId: d.storeId,
                              storeSlug: d.storeSlug,
                              storeName: d.storeName,
                              minOrder: d.minOrder,
                            }}
                          />
                        </div>
                      </div>
                      <p className="mt-2.5 truncate text-[13px] font-bold">{d.name}</p>
                      <div className="mt-0.5 flex items-baseline gap-1.5">
                        <span className="price text-base font-extrabold">{ksh(d.price)}</span>
                        <span className="price text-xs text-faint line-through">{ksh(d.originalPrice)}</span>
                      </div>
                      <div className="mt-1.5 flex items-center gap-1 text-[11px] font-semibold text-quiet">
                        <Timer className="h-3 w-3" />
                        <Countdown endsAt={d.endsAt} />
                      </div>
                      {low && (
                        <p
                          className="anim-pulse-soft mt-1 text-[11px] font-extrabold"
                          style={{ color: "var(--km-accent)" }}
                        >
                          Only {left} left!
                        </p>
                      )}
                      <button
                        onClick={() =>
                          add({
                            productId: d.productId,
                            dealId: d.id,
                            name: d.name,
                            image: d.image,
                            price: d.price,
                            storeId: d.storeId,
                            storeSlug: d.storeSlug,
                            storeName: d.storeName,
                            minOrder: d.minOrder,
                          })
                        }
                        className="tap mt-auto flex w-full items-center justify-center gap-1.5 rounded-full py-2.5 pt-2.5 text-xs font-extrabold text-white transition hover:brightness-110"
                        style={{ background: "var(--km-primary)" }}
                      >
                        <Plus className="h-3.5 w-3.5" /> Add to cart
                      </button>
                    </div>
                  );
                })}
              </div>

              {more > 0 && (
                <button
                  onClick={() => setOpenStores((s) => ({ ...s, [group.name]: true }))}
                  className="tap mt-3.5 flex items-center gap-1 text-xs font-bold text-white/70 transition hover:text-white"
                >
                  Show {more} more from {group.name}
                  <ChevronDown className="h-3.5 w-3.5" />
                </button>
              )}
              {isOpen && group.items.length > VISIBLE_PER_STORE && (
                <button
                  onClick={() => setOpenStores((s) => ({ ...s, [group.name]: false }))}
                  className="tap mt-3.5 flex items-center gap-1 text-xs font-bold text-white/70 transition hover:text-white"
                >
                  Show less
                  <ChevronDown className="h-3.5 w-3.5 rotate-180" />
                </button>
              )}
            </div>
          );
        })}

        {(hidden > 0 || expanded) && (
          <button
            onClick={() => setExpanded((v) => !v)}
            className="tap mt-8 flex w-full items-center justify-center gap-2 rounded-full bg-white/10 py-3 text-sm font-extrabold text-white ring-1 ring-inset ring-white/15 transition hover:bg-white/15"
          >
            {expanded ? "Show fewer deals" : `Show more deals (${hidden} more store${hidden > 1 ? "s" : ""})`}
            <ChevronDown className={`h-4 w-4 transition ${expanded ? "rotate-180" : ""}`} />
          </button>
        )}
      </div>
    </div>
  );
}
