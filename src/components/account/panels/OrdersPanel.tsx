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


interface AccountOrder {
  id: number;
  orderNo: string;
  total: number;
  status: string;
  storeName: string;
  createdAt: string;
}

const ORDER_STATUS: Record<string, { label: string; tone: string }> = {
  placed: { label: "Placed", tone: "bg-sky-100 text-sky-800 dark:bg-sky-500/15 dark:text-sky-300" },
  accepted: { label: "Accepted", tone: "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300" },
  preparing: { label: "Preparing", tone: "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300" },
  ready: { label: "Ready", tone: "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300" },
  on_the_way: { label: "On the way", tone: "bg-violet-100 text-violet-800 dark:bg-violet-500/15 dark:text-violet-300" },
  delivered: { label: "Delivered", tone: "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300" },
  cancelled: { label: "Cancelled", tone: "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300" },
  rejected: { label: "Rejected", tone: "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300" },
};

export function OrdersPanel({ phone }: { phone: string }) {
  const [items, setItems] = useState<AccountOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/orders", { cache: "no-store" });
        const json = await res.json();
        if (!cancelled) {
          if (json.ok) setItems(json.data.slice(0, 5));
          else setError(json.error ?? "Could not load your orders.");
        }
      } catch {
        if (!cancelled) setError("Network problem â€” check your connection.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <Card className="p-6">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-lg font-extrabold">Recent orders <span className="text-sm text-faint">({phone})</span></h2>
        <Link href="/orders" className="inline-flex items-center gap-1 text-xs font-extrabold" style={{ color: "var(--km-primary)" }}>
          View all <ChevronRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {error && (
        <div className="mt-4">
          <Notice icon={<ShieldCheck className="h-4 w-4" />}>{error}</Notice>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-10">
          <Loader2 className="anim-spin h-5 w-5 text-quiet" />
        </div>
      ) : items.length === 0 ? (
        <div className="mt-6 rounded-(--radius-md) border border-dashed border-edge bg-mist/40 p-6 text-center">
          <Package className="mx-auto h-8 w-8 text-faint" />
          <p className="mt-2 text-sm font-bold">No orders yet</p>
          <p className="mt-1 text-xs text-quiet">Your orders will appear here as soon as you place one.</p>
          <Link href="/#stores" className="mt-4 inline-flex items-center gap-1.5 text-xs font-extrabold" style={{ color: "var(--km-primary)" }}>
            Browse stores <ChevronRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      ) : (
        <ul className="mt-4 space-y-2.5">
          {items.map((o) => {
            const meta = ORDER_STATUS[o.status] ?? { label: o.status, tone: "bg-mist text-quiet" };
            return (
              <li key={o.id}>
                <Link href={`/order/${o.id}`} className="tap card-hover flex items-center justify-between gap-3 rounded-(--radius-md) border border-edge bg-surface p-4">
                  <div className="min-w-0">
                    <p className="price text-sm font-extrabold">{o.orderNo}</p>
                    <p className="mt-0.5 truncate text-xs text-quiet">{o.storeName} Â· {new Date(o.createdAt).toLocaleDateString()}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <span className="price text-sm font-extrabold">KSh {o.total}</span>
                    <span className={`rounded-full px-2.5 py-1 text-[11px] font-extrabold ${meta.tone}`}>{meta.label}</span>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

/* ---------------- Favourites (inline wishlist) ---------------- */


