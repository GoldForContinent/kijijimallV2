"use client";

import { useState, useEffect, useMemo } from "react";
import { LayoutDashboard, ClipboardList, Bike, Receipt, BadgeCheck, Stethoscope, Layers, Flame, Boxes, Palette, Home, Search, Check, X, AlertTriangle, Clock, Phone, MessageCircle, Eye, RefreshCw, ShieldCheck, TrendingUp, MapPin, Plus, Trash2, Star, ChevronRight, ChevronDown, DollarSign, Inbox, Store as StoreIcon, CheckCircle2, XCircle, AlertCircle, CreditCard, Building, ChefHat, RotateCcw, CalendarCheck, Timer, Download, FileText, Users, HandCoins } from "lucide-react";
import { cn, ksh, timeAgo } from "@/lib/utils";
import { Button, Card, Chip, EmptyState, Field, Notice, Skeleton, SkeletonCircle, SkeletonText, inputCls } from "@/components/ui";
import type { AData, AStore, AHousing, AViewingRequest, AKitchenOrder, AOrder, AConsultation, AListing, ARider } from "./adminTypes";
import { Tile, PanelHead, Input, ColorInput, IconBtn } from "./adminShared";


export function CommunityTab({ data, act }: { data: AData; act: (a: string, p?: Record<string, unknown>) => Promise<boolean> }) {
  const [kindFilter, setKindFilter] = useState("all");
  const [search, setSearch] = useState("");

  const list = data.listings.filter((l) => {
    if (kindFilter !== "all" && l.kind !== kindFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      if (!l.title.toLowerCase().includes(q) && !l.sellerPhone.includes(q)) return false;
    }
    return true;
  });

  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PanelHead
          title="Community Marketplace & Services Moderation Desk"
          sub="Monitor peer-to-peer listings (farm produce, second-hand goods) and local service providers (fundis, salons)."
        />
        <div className="flex gap-1.5">
          {[
            { id: "all", label: "ALL" },
            { id: "item", label: "ITEMS" },
            { id: "service", label: "SERVICES" },
          ].map((k) => (
            <button
              key={k.id}
              onClick={() => setKindFilter(k.id)}
              className={cn(
                "rounded-full px-3 py-1 text-xs font-bold transition",
                kindFilter === k.id ? "bg-ink text-white" : "bg-surface2 text-quiet hover:text-body"
              )}
            >
              {k.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-3.5 flex items-center gap-2 rounded-full border border-edge bg-surface2 px-3.5 py-1.5">
        <Search className="h-4 w-4 text-faint" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by listing title or seller phoneâ€¦"
          className="w-full bg-transparent text-xs font-medium outline-none placeholder:text-faint"
        />
      </div>

      <div className="mt-4 space-y-3">
        {list.map((l) => (
          <div key={l.id} className="flex flex-wrap items-center justify-between gap-3 rounded-(--radius-md) border border-edge p-3.5">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              {l.image && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={l.image} alt="" className="h-12 w-12 rounded-(--radius-sm) object-cover shrink-0" />
              )}
              <div className="min-w-0">
                <p className="font-extrabold text-sm truncate">{l.title}</p>
                <p className="text-xs text-quiet">
                  {l.category} Â· {l.zoneName} Â· By {l.sellerName} ({l.sellerPhone}) Â· {timeAgo(l.createdAt)}
                </p>
                {l.sellerUserId && (
                  <p className="text-[10px] font-extrabold text-faint mt-0.5">
                    Owner: #{l.sellerUserId} Â· {l.sellerNameFromAccount || l.sellerName}
                  </p>
                )}
                <p className="price font-bold text-xs mt-0.5" style={{ color: "var(--km-accent)" }}>
                  {l.kind === "service" ? l.rateNote || ksh(l.price) : ksh(l.price)}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => act("listingToggle", { id: l.id })}
                className={cn(
                  "tap rounded-full px-3 py-1 text-xs font-extrabold transition",
                  l.isActive
                    ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                    : "bg-mist text-quiet"
                )}
              >
                {l.isActive ? "Live" : "Hidden"}
              </button>
              <button
                onClick={() => act("listingDelete", { id: l.id })}
                className="tap rounded-(--radius-sm) border border-edge p-1.5 text-quiet hover:text-rose-600 transition"
                aria-label="Delete listing"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}
        {list.length === 0 && <EmptyState className="my-6" title="No listings found" sub="Try adjusting filters." />}
      </div>
    </Card>
  );
}

/* ================= TAB 9: HOT DEALS ================= */



