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


interface Notif {
  id: number;
  title: string;
  body: string | null;
  link: string | null;
  isRead: boolean;
  createdAt: string;
}

export function NotificationsPanel() {
  const [items, setItems] = useState<Notif[]>([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    try {
      const res = await fetch("/api/notifications", { cache: "no-store" });
      const json = await res.json();
      if (json.ok) {
        setItems(json.data.items);
        setUnread(json.data.unread);
      } else {
        setError(json.error ?? "Could not load your notifications.");
      }
    } catch {
      setError("Network problem â€” check your connection.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!cancelled) await load();
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const markRead = async (id: number) => {
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    }).catch(() => undefined);
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    setUnread((u) => Math.max(0, u - 1));
  };

  const markAll = async () => {
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ all: true }),
    }).catch(() => undefined);
    setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnread(0);
  };

  const clearAll = async () => {
    if (!window.confirm("Clear all notifications?")) return;
    await fetch("/api/notifications", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ all: true }),
    }).catch(() => undefined);
    setItems([]);
    setUnread(0);
  };

  return (
    <Card className="p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display flex items-center gap-2 text-lg font-extrabold">
          Notifications
          {unread > 0 && <Badge tone="accent">{unread} new</Badge>}
        </h2>
        {items.length > 0 && (
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={markAll}>
              Mark all read
            </Button>
            <Button size="sm" variant="outline" onClick={clearAll}>
              Clear all
            </Button>
          </div>
        )}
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
          <Bell className="mx-auto h-8 w-8 text-faint" />
          <p className="mt-2 text-sm font-bold">All caught up</p>
          <p className="mt-1 text-xs text-quiet">Order updates and alerts will appear here.</p>
        </div>
      ) : (
        <div className="mt-4 space-y-2.5">
          {items.map((n) => (
            <div
              key={n.id}
              className={cn(
                "flex items-start gap-3 rounded-(--radius-md) border p-3.5",
                n.isRead ? "border-edge bg-surface" : "border-(--km-primary)/40 bg-(--km-primary)/5"
              )}
            >
              <span
                className={cn(
                  "mt-0.5 h-2.5 w-2.5 shrink-0 rounded-full",
                  n.isRead ? "bg-edge" : "bg-(--km-accent)"
                )}
              />
              <div className="min-w-0 flex-1">
                {n.link ? (
                  <Link href={n.link} onClick={() => markRead(n.id)} className="tap block text-sm font-extrabold hover:underline">
                    {n.title}
                  </Link>
                ) : (
                  <p className="text-sm font-extrabold">{n.title}</p>
                )}
                {n.body && <p className="mt-0.5 text-xs leading-relaxed text-quiet">{n.body}</p>}
                <p className="mt-1 text-[10px] font-bold uppercase tracking-wider text-faint">
                  {new Date(n.createdAt).toLocaleString()}
                </p>
              </div>
              {!n.isRead && (
                <button onClick={() => markRead(n.id)} className="tap shrink-0 text-xs font-bold text-quiet transition hover:text-body">
                  Mark read
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

/* ---------------- Profile (name, credentials, 18+ details) ---------------- */


