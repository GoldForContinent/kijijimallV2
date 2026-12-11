"use client";

import { useState, useEffect, useMemo } from "react";
import { LayoutDashboard, ClipboardList, Bike, Receipt, BadgeCheck, Stethoscope, Layers, Flame, Boxes, Palette, Home, Search, Check, X, AlertTriangle, Clock, Phone, MessageCircle, Eye, RefreshCw, ShieldCheck, TrendingUp, MapPin, Plus, Trash2, Star, ChevronRight, ChevronDown, DollarSign, Inbox, Store as StoreIcon, CheckCircle2, XCircle, AlertCircle, CreditCard, Building, ChefHat, RotateCcw, CalendarCheck, Timer, Download, FileText, Users, HandCoins } from "lucide-react";
import { cn, ksh, timeAgo } from "@/lib/utils";
import { Button, Card, Chip, EmptyState, Field, Notice, Skeleton, SkeletonCircle, SkeletonText, inputCls } from "@/components/ui";
import type { AData, AStore, AHousing, AViewingRequest, AKitchenOrder, AOrder, AConsultation, AListing, ARider } from "./adminTypes";
import { Tile, PanelHead, Input, ColorInput, IconBtn, FilterPills, SearchBar } from "./adminShared";


export function CommunityTab({ data, act }: { data: AData; act: (a: string, p?: Record<string, unknown>) => Promise<boolean> }) {
  const [kindFilter, setKindFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "needs_approval" | "hidden" | "live">("all");
  const [search, setSearch] = useState("");

  const list = data.listings.filter((l) => {
    if (kindFilter !== "all" && l.kind !== kindFilter) return false;
    const needsApproval = !l.isActive && l.kind === "service";
    const isHidden = !l.isActive && l.kind !== "service";
    const isLive = l.isActive;
    if (statusFilter === "needs_approval" && !needsApproval) return false;
    if (statusFilter === "hidden" && !isHidden) return false;
    if (statusFilter === "live" && !isLive) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      if (!l.title.toLowerCase().includes(q) && !l.sellerPhone.includes(q)) return false;
    }
    return true;
  });

  return (
    <div className="space-y-4">
      <Card className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <PanelHead
            title="Community Marketplace & Services Moderation Desk"
            sub="See every post. Regular items can go live immediately; services need approval. You can hide, delete, or ban the account tied to a post."
          />
          <div className="flex flex-wrap items-center gap-2">
            <FilterPills value={kindFilter} options={["all", "item", "service"] as const} onChange={setKindFilter} />
            <FilterPills value={statusFilter} options={["all", "needs_approval", "hidden", "live"] as const} onChange={setStatusFilter} />
          </div>
        </div>
        <SearchBar
          value={search}
          onChange={setSearch}
          placeholder="Search by listing title or seller phone."
          className="mt-3.5"
        />

        <div className="mt-4 space-y-3">
          {list.map((l) => (
            <div key={l.id} className="flex flex-wrap items-center justify-between gap-3 rounded-(--radius-md) border border-edge p-3.5">
              <div className="flex items-center gap-3 min-w-0 flex-1">
                {l.image && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={l.image} alt="" className="h-12 w-12 rounded-(--radius-sm) object-cover shrink-0" />
                )}
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-extrabold text-sm truncate">{l.title}</p>
                    <span className="rounded-full bg-mist px-2 py-0.5 text-[10px] font-bold text-quiet uppercase">{l.kind}</span>
                    {!l.isActive && l.kind === "service" && (
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-extrabold text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">NEEDS APPROVAL</span>
                    )}
                    {!l.isActive && l.kind !== "service" && (
                      <span className="rounded-full bg-mist px-2 py-0.5 text-[10px] font-extrabold text-quiet">HIDDEN</span>
                    )}
                  </div>
                  <p className="text-xs text-quiet">
                    {l.category} ? {l.zoneName} ? By {l.sellerName} ({l.sellerPhone}) ? {timeAgo(l.createdAt)}
                  </p>
                  {l.sellerUserId && (
                    <p className="text-[10px] font-extrabold text-faint mt-0.5">
                      Account: #{l.sellerUserId} ? {l.sellerNameFromAccount || l.sellerName}
                    </p>
                  )}
                  <p className="price font-bold text-xs mt-0.5" style={{ color: "var(--km-accent)" }}>
                    {l.kind === "service" ? l.rateNote || ksh(l.price) : ksh(l.price)}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => void act("listingBoost", { id: l.id, boosted: !l.boosted, days: 3 })}
                  className={cn(
                    "tap flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-extrabold transition",
                    l.boosted
                      ? "border-amber-300 bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"
                      : "border-edge text-quiet hover:border-(--km-primary)/40 hover:text-body"
                  )}
                  title={l.boosted ? "Remove boost" : "Boost for 3 days"}
                >
                  <TrendingUp className="h-3.5 w-3.5" />
                  {l.boosted ? "Boosted" : "Boost"}
                </button>
                <button
                  onClick={() => void act("listingSetActive", { id: l.id, isActive: !l.isActive })}
                  className={cn(
                    "tap rounded-full px-3 py-1 text-xs font-extrabold transition",
                    l.isActive
                      ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                      : "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300"
                  )}
                >
                  {l.isActive ? "Live (hide)" : (l.kind === "service" ? "Approve" : "Show")}
                </button>
                <button
                  onClick={() => { if (confirm("Delete this post permanently?")) void act("listingDelete", { id: l.id }); }}
                  className="tap rounded-(--radius-sm) border border-edge p-1.5 text-quiet hover:text-rose-600 transition"
                  aria-label="Delete listing"
                  title="Delete post"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
                {l.sellerUserId && (
                  <button
                    onClick={() => {
                      const reason = prompt("Ban this account? Optional reason (audit log):", "Banned from listing moderation");
                      if (reason === null) return;
                      void act("listingBanSeller", { id: l.id, reason: reason || "Banned from listing moderation" });
                    }}
                    className="tap rounded-full border border-rose-200 px-2.5 py-1 text-[11px] font-extrabold text-rose-700 hover:bg-rose-50 dark:border-rose-500/30 dark:text-rose-300"
                    title="Ban the account tied to this post and hide their listings"
                  >
                    Ban account
                  </button>
                )}
              </div>
            </div>
          ))}
          {list.length === 0 && <EmptyState className="my-6" title="No listings found" sub="Try adjusting filters." />}
        </div>
      </Card>

      <Card className="p-5">
        <PanelHead
          title="Store Products Moderation"
          sub="Products are tied to stores. Hide/archive or delete a product here without banning the whole store account."
        />
        <div className="mt-4 space-y-2 max-h-[420px] overflow-auto">
          {(data.products ?? []).slice(0, 200).map((p) => (
            <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 rounded-(--radius-md) border border-edge p-3">
              <div className="min-w-0">
                <p className="font-bold text-sm truncate">{p.name}</p>
                <p className="text-xs text-quiet">
                  {p.storeName} ? Store #{p.storeId}{p.category ? ` ? ${p.category}` : ""} ? {ksh(p.price)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => void act("productSetActive", { id: p.id, isActive: !p.isActive })}
                  className={cn(
                    "tap rounded-full px-3 py-1 text-xs font-extrabold transition",
                    p.isActive ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300" : "bg-mist text-quiet"
                  )}
                >
                  {p.isActive ? "Live (archive)" : "Archived"}
                </button>
                <button
                  onClick={() => { if (confirm("Delete this product permanently?")) void act("productDelete", { id: p.id }); }}
                  className="tap rounded-(--radius-sm) border border-edge p-1.5 text-quiet hover:text-rose-600 transition"
                  aria-label="Delete product"
                  title="Delete product"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
          {(data.products ?? []).length === 0 && <EmptyState className="my-6" title="No store products" sub="Products created by vendors will appear here." />}
        </div>
      </Card>
    </div>
  );
}


/* ================= TAB 9: HOT DEALS ================= */




