"use client";

import { useState } from "react";
import { Droplets, Plus, Minus, RotateCcw, CalendarClock, Check, ArrowRight } from "lucide-react";
import { useCart } from "../cart/CartContext";
import { Img } from "../Img";
import { cn, ksh } from "@/lib/utils";
import type { ShopProduct, StoreBase } from "./ShopFlow";
import { Card } from "../ui";

export function ReorderFlow({
  store,
  products,
  lastOrder,
}: {
  store: StoreBase;
  products: ShopProduct[];
  lastOrder: {
    orderNo: string;
    total: number;
    items: Array<{ productId: number; name: string; image?: string; price: number; qty: number }>;
  } | null;
}) {
  const [qty, setQty] = useState<Record<number, number>>({});
  const [schedule, setSchedule] = useState(false);
  const { add, checkoutNow, showToast } = useCart();

  const totalQty = Object.values(qty).reduce((a, b) => a + b, 0);
  const total = products.reduce((sum, p) => {
    const q = qty[p.id] ?? 0;
    return sum + q * (p.deal ? p.deal.price : p.price);
  }, 0);

  const repeatLast = () => {
    if (!lastOrder) return;
    const next: Record<number, number> = {};
    for (const it of lastOrder.items) next[it.productId] = (next[it.productId] ?? 0) + it.qty;
    setQty(next);
    showToast("Loaded your last order");
  };

  const goCheckout = () => {
    for (const p of products) {
      const q = qty[p.id] ?? 0;
      if (q <= 0) continue;
      add(
        {
          productId: p.id,
          dealId: p.deal?.id,
          name: p.name,
          image: p.image,
          price: p.deal ? p.deal.price : p.price,
          storeId: store.id,
          storeSlug: store.slug,
          storeName: store.name,
          minOrder: store.minOrder,
        },
        q
      );
    }
    checkoutNow();
  };

  return (
    <div className="space-y-4">
      {lastOrder && (
        <button
          onClick={repeatLast}
          className="tap group relative flex w-full items-center justify-between overflow-hidden rounded-(--radius-lg) bg-ink px-5 py-4 text-left text-white shadow-md"
        >
          <span
            aria-hidden
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "radial-gradient(70% 130% at 0% 0%, color-mix(in srgb, var(--km-primary) 38%, transparent), transparent 60%)",
            }}
          />
          <span className="relative flex items-center gap-3.5">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10">
              <RotateCcw className="h-5 w-5" style={{ color: "var(--km-primary)" }} />
            </span>
            <span className="min-w-0">
              <span className="font-display block text-sm font-extrabold">Repeat my last order</span>
              <span className="block truncate text-xs text-white/60">
                {lastOrder.orderNo} · {lastOrder.items.length} item{lastOrder.items.length > 1 ? "s" : ""} ·{" "}
                {ksh(lastOrder.total)}
              </span>
            </span>
          </span>
          <ArrowRight
            className="relative h-4 w-4 shrink-0 transition group-hover:translate-x-0.5"
            style={{ color: "var(--km-accent)" }}
          />
        </button>
      )}

      <div className="grid gap-3.5 md:grid-cols-2">
        {products.map((p) => {
          const q = qty[p.id] ?? 0;
          return (
            <div
              key={p.id}
              className={cn(
                "rounded-(--radius-lg) border bg-surface p-4 shadow-xs transition",
                q > 0 ? "shadow-md" : "border-edge"
              )}
              style={q > 0 ? { borderColor: "color-mix(in srgb, var(--km-primary) 50%, var(--km-edge))" } : undefined}
            >
              <div className="flex gap-3.5">
                <Img src={p.image} alt={p.name} className="h-20 w-20 shrink-0 rounded-(--radius-sm)" />
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1.5 text-sm font-extrabold">
                    <Droplets className="h-4 w-4 shrink-0" style={{ color: "var(--km-primary)" }} />
                    {p.name}
                  </p>
                  <div className="mt-1 flex items-baseline gap-1.5">
                    <span className="price font-extrabold">
                      {ksh(p.deal ? p.deal.price : p.price)}
                    </span>
                    {p.deal && <span className="price text-xs text-faint line-through">{ksh(p.price)}</span>}
                    {p.deal && (
                      <span
                        className="rounded-full px-1.5 py-0.5 text-[9px] font-extrabold text-white"
                        style={{ background: "var(--km-accent)" }}
                      >
                        DEAL
                      </span>
                    )}
                  </div>
                  {p.description && <p className="mt-1 line-clamp-1 text-[11px] text-quiet">{p.description}</p>}
                </div>
              </div>
              <div className="mt-3.5 flex items-center justify-between">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-quiet">Quantity</span>
                <div className="flex items-center gap-2.5 rounded-full bg-mist p-1">
                  <button
                    onClick={() => setQty((prev) => ({ ...prev, [p.id]: Math.max(0, (prev[p.id] ?? 0) - 1) }))}
                    className="tap flex h-8 w-8 items-center justify-center rounded-full bg-surface text-body/70 shadow-xs transition hover:text-body"
                    aria-label={`Remove one ${p.name}`}
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="price font-display w-5 text-center text-sm font-extrabold">{q}</span>
                  <button
                    onClick={() => setQty((prev) => ({ ...prev, [p.id]: Math.min(99, (prev[p.id] ?? 0) + 1) }))}
                    className="tap flex h-8 w-8 items-center justify-center rounded-full text-white shadow-sm transition hover:brightness-110"
                    style={{ background: "var(--km-primary)" }}
                    aria-label={`Add one ${p.name}`}
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* weekly schedule */}
      <Card className="p-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3.5">
            <span className="tint flex h-11 w-11 shrink-0 items-center justify-center rounded-full">
              <CalendarClock className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-extrabold">Weekly water schedule</p>
              <p className="mt-0.5 text-xs text-quiet">Same cans, every Friday, 7–9am window</p>
            </div>
          </div>
          <button
            role="switch"
            aria-checked={schedule}
            onClick={() => {
              setSchedule(!schedule);
              showToast(schedule ? "Schedule removed" : "Weekly delivery saved for Fridays");
            }}
            className={cn("tap relative h-7 w-12 shrink-0 rounded-full transition", schedule ? "" : "bg-mist")}
            style={schedule ? { background: "var(--km-primary)" } : undefined}
          >
            <span
              className={cn(
                "absolute top-0.5 flex h-6 w-6 items-center justify-center rounded-full bg-white shadow transition-all",
                schedule ? "left-[22px]" : "left-0.5"
              )}
            >
              {schedule && <Check className="h-3 w-3" style={{ color: "var(--km-primary)" }} />}
            </span>
          </button>
        </div>
      </Card>

      {/* sticky order bar */}
      {totalQty > 0 && (
        <div className="sticky bottom-20 z-40 md:bottom-4">
          <button
            onClick={goCheckout}
            className="tap anim-pop flex w-full items-center justify-between rounded-(--radius-lg) bg-ink px-6 py-4 font-display font-extrabold text-white shadow-2xl"
          >
            <span>
              Checkout · {totalQty} can{totalQty > 1 ? "s" : ""}
            </span>
            <span className="price">{ksh(total)}</span>
          </button>
        </div>
      )}
    </div>
  );
}
