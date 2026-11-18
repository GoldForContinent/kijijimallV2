"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Flame, Plus, Timer } from "lucide-react";
import { useCart } from "@/components/cart/CartContext";
import { SaveButton } from "@/components/wishlist/SaveButton";
import { discountPct, ksh } from "@/lib/utils";
import { Img } from "@/components/Img";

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
  featured: boolean;
  /** 0–1 admin traffic weight for the fair homepage rotation. */
  weight: number;
  storeId: number;
  storeSlug: string;
  storeName: string;
  minOrder: number;
}

export function Countdown({ endsAt }: { endsAt: string }) {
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

/** Shared deal card used by the homepage teaser and the full /deals page. */
export function DealCard({ deal, showStore = false }: { deal: DealItem; showStore?: boolean }) {
  const { add } = useCart();
  const left = Math.max(0, deal.stockLimit - deal.sold);
  const low = left <= 6;

  return (
    <div className="anim-fade-up group flex h-full flex-col overflow-hidden rounded-(--radius-md) bg-surface p-2.5 text-body shadow-lg">
      <div className="relative">
        <Img src={deal.image} alt={deal.name} className="h-28 rounded-(--radius-sm) md:h-32" zoom />
        <span
          className="absolute left-2 top-2 flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-extrabold text-white shadow-sm"
          style={{ background: "var(--km-accent)" }}
        >
          <Flame className="h-3 w-3" />
          {discountPct(deal.originalPrice, deal.price)}%
        </span>
        <div className="absolute right-2 top-2">
          <SaveButton
            overlay
            size="sm"
            draft={{
              kind: "deal",
              id: deal.id,
              dealId: deal.id,
              productId: deal.productId,
              title: deal.name,
              image: deal.image,
              price: deal.price,
              subtitle: deal.storeName,
              storeId: deal.storeId,
              storeSlug: deal.storeSlug,
              storeName: deal.storeName,
              minOrder: deal.minOrder,
            }}
          />
        </div>
      </div>

      <p className="mt-2.5 truncate text-[13px] font-bold">{deal.name}</p>
      {showStore && (
        <Link
          href={`/store/${deal.storeSlug}`}
          className="group/store mt-0.5 flex items-center gap-1 text-[11px] font-semibold text-quiet transition hover:text-body"
        >
          at {deal.storeName}
          <ArrowRight className="h-3 w-3 transition group-hover/store:translate-x-0.5" />
        </Link>
      )}
      <div className="mt-0.5 flex items-baseline gap-1.5">
        <span className="price text-base font-extrabold">{ksh(deal.price)}</span>
        <span className="price text-xs text-faint line-through">{ksh(deal.originalPrice)}</span>
      </div>
      <div className="mt-1.5 flex items-center gap-1 text-[11px] font-semibold text-quiet">
        <Timer className="h-3 w-3" />
        <Countdown endsAt={deal.endsAt} />
      </div>
      {low && (
        <p className="anim-pulse-soft mt-1 text-[11px] font-extrabold" style={{ color: "var(--km-accent)" }}>
          Only {left} left!
        </p>
      )}
      <button
        onClick={() =>
          add({
            productId: deal.productId,
            dealId: deal.id,
            name: deal.name,
            image: deal.image,
            price: deal.price,
            storeId: deal.storeId,
            storeSlug: deal.storeSlug,
            storeName: deal.storeName,
            minOrder: deal.minOrder,
          })
        }
        className="tap mt-auto flex w-full items-center justify-center gap-1.5 rounded-full py-2.5 text-xs font-extrabold text-white transition hover:brightness-110"
        style={{ background: "var(--km-primary)" }}
      >
        <Plus className="h-3.5 w-3.5" /> Add to cart
      </button>
    </div>
  );
}
