"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { User2, MapPin, Heart, Package, Bell, Settings, LogOut, ChevronRight, Phone, Mail, Star, X, Store, Building, Bike, ShieldCheck, Menu, Plus, Flag, CalendarDays, Check, Loader2, KeyRound, Trash2, Eye, EyeOff, Lock } from "lucide-react";
import { Badge, Button, Card, Field, Notice, inputCls } from "@/components/ui";
import { cn } from "@/lib/utils";
import { formatDob, isAdultDob, isValidEmail, maxDobForAdult, SEX_OPTIONS } from "@/lib/identity";
import { useCart } from "@/components/cart/CartContext";
import { useWishlist } from "@/components/wishlist/WishlistContext";
import type { ProfileUser } from "../accountTypes";


export function FavouritesPanel() {
  const { items, count, remove } = useWishlist();
  const { add, setOpen } = useCart();
  const preview = items.slice(0, 4);

  return (
    <Card className="p-6">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-lg font-extrabold">Favourites <span className="text-sm text-faint">({count} saved)</span></h2>
        <Link href="/wishlist" className="inline-flex items-center gap-1 text-xs font-extrabold" style={{ color: "var(--km-primary)" }}>
          Open wishlist <ChevronRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {items.length === 0 ? (
        <div className="mt-6 rounded-(--radius-md) border border-dashed border-edge bg-mist/40 p-6 text-center">
          <Heart className="mx-auto h-8 w-8 text-faint" />
          <p className="mt-2 text-sm font-bold">Nothing saved yet</p>
          <p className="mt-1 text-xs text-quiet">Tap the heart on any product, deal, listing or house and it will land here.</p>
        </div>
      ) : (
        <div className="mt-4 space-y-2.5">
          {preview.map((it) => {
            const isBuyable = it.kind === "product" || it.kind === "deal";
            return (
              <div key={it.key} className="flex items-center gap-3 rounded-(--radius-md) border border-edge p-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-(--radius-sm) bg-mist">
                  {it.image ? (
                    <img src={it.image} alt={it.title} className="h-full w-full object-cover" />
                  ) : (
                    <Heart className="h-5 w-5 text-faint" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-extrabold">{it.title}</p>
                  {it.subtitle && <p className="mt-0.5 truncate text-[11px] text-quiet">{it.subtitle}</p>}
                  <p className="price mt-0.5 text-sm font-extrabold">KSh {it.price}{it.kind === "house" ? "/mo" : ""}</p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {isBuyable && (
                    <button
                      onClick={() => {
                        add({
                          productId: it.productId ?? it.id,
                          dealId: it.dealId,
                          name: it.title,
                          image: it.image,
                          price: it.price,
                          storeId: it.storeId ?? 0,
                          storeSlug: it.storeSlug ?? "",
                          storeName: it.storeName ?? "Store",
                          minOrder: it.minOrder,
                        });
                        setOpen(true);
                      }}
                      className="tap rounded-full px-3 py-2 text-xs font-extrabold text-white"
                      style={{ background: "var(--km-primary)" }}
                    >
                      Add to cart
                    </button>
                  )}
                  <button
                    onClick={() => remove(it.key)}
                    className="tap flex h-9 w-9 items-center justify-center rounded-full border border-edge text-quiet transition hover:border-(--km-primary)/40 hover:text-body"
                    aria-label={`Remove ${it.title}`}
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
          {items.length > preview.length && (
            <Link href="/wishlist" className="inline-flex items-center gap-1 text-xs font-bold" style={{ color: "var(--km-primary)" }}>
              + {items.length - preview.length} more <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>
      )}
    </Card>
  );
}

/* ---------------- Settings (real toggles) ---------------- */


