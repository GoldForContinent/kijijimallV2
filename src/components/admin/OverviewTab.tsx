"use client";

import { useState, useEffect, useMemo } from "react";
import { LayoutDashboard, ClipboardList, Bike, Receipt, BadgeCheck, Stethoscope, Layers, Flame, Boxes, Palette, Home, Search, Check, X, AlertTriangle, Clock, Phone, MessageCircle, Eye, RefreshCw, ShieldCheck, TrendingUp, MapPin, Plus, Trash2, Star, ChevronRight, ChevronDown, DollarSign, Inbox, Store as StoreIcon, CheckCircle2, XCircle, AlertCircle, CreditCard, Building, ChefHat, RotateCcw, CalendarCheck, Timer, Download, FileText, Users, HandCoins } from "lucide-react";
import { cn, ksh, timeAgo } from "@/lib/utils";
import { Button, Card, Chip, EmptyState, Field, Notice, Skeleton, SkeletonCircle, SkeletonText, inputCls } from "@/components/ui";
import type { AData, AStore, AHousing, AViewingRequest, AKitchenOrder, AOrder, AConsultation, AListing, ARider } from "./adminTypes";
import { Tile, PanelHead, Input, ColorInput, IconBtn } from "./adminShared";


export function OverviewTab({ data, go }: { data: AData; go: (k: string) => void }) {
  const quickActions = [
    {
      key: "verify",
      label: "Store & House Queue",
      value: data.stats.pendingStores + data.stats.pendingHouses,
      hint: `${data.stats.pendingStores} stores Â· ${data.stats.pendingHouses} houses`,
      icon: <BadgeCheck className="h-4 w-4" />,
      hot: data.stats.pendingStores + data.stats.pendingHouses > 0,
    },
    {
      key: "verticals",
      label: "Vertical Hubs & SLAs",
      value: `${data.stats.delayedKitchenOrders} delayed`,
      hint: `${data.kitchenOrders.length} tickets Â· ${data.stats.pendingViewings} viewings`,
      icon: <ChefHat className="h-4 w-4" />,
      hot: data.stats.delayedKitchenOrders > 0 || data.stats.pendingViewings > 0,
    },
    {
      key: "pharmacy",
      label: "Pharmacy Consults",
      value: data.stats.pendingConsults,
      hint: `${data.stats.pendingConsults} awaiting review`,
      icon: <Stethoscope className="h-4 w-4" />,
      hot: data.stats.pendingConsults > 0,
    },
    {
      key: "riders",
      label: "Boda COD Cash",
      value: ksh(data.riders.reduce((s, r) => s + r.codDue, 0)),
      hint: "Cash in custody on the road",
      icon: <Bike className="h-4 w-4" />,
      hot: data.riders.some((r) => r.codDue > 0),
    },
  ];

  return (
    <>
      <div className="grid gap-3 sm:grid-cols-4">
        <Tile icon={<StoreIcon className="h-4 w-4" />} label="Active Partners" value={String(data.stores.filter((s) => s.isVerified).length)} sub="Verified stores" />
        <Tile icon={<Bike className="h-4 w-4" />} label="Boda Fleet" value={String(data.riders.length)} sub={`${data.riders.filter((r) => r.isActive).length} on duty`} />
        <Tile icon={<Layers className="h-4 w-4" />} label="Listings & Services" value={String(data.stats.listings)} sub="Direct peer-to-peer" />
        <Tile icon={<Building className="h-4 w-4" />} label="Verified Houses" value={String(data.housing.filter((h) => h.status === "verified").length)} sub="Rentals" />
      </div>

      <Card className="p-5">
        <PanelHead title="Operations Pulse" sub="Real-time multi-flow monitor for neighbourhood logistics and regulatory trust." />

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {quickActions.map((a) => (
            <button
              key={a.key}
              onClick={() => go(a.key)}
              className={cn(
                "tap group flex items-start gap-3 rounded-(--radius-md) border p-3.5 text-left transition",
                a.hot
                  ? "border-amber-200 bg-amber-50/50 hover:border-amber-300 dark:border-amber-500/20 dark:bg-amber-500/5"
                  : "border-edge bg-surface hover:border-(--km-primary)/40"
              )}
            >
              <span
                className={cn(
                  "flex h-9 w-9 shrink-0 items-center justify-center rounded-(--radius-sm)",
                  a.hot ? "bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300" : "tint"
                )}
                aria-hidden
              >
                {a.icon}
              </span>
              <div className="min-w-0 flex-1">
                <span className="price font-display block text-lg font-extrabold leading-none">{a.value}</span>
                <span className="mt-1 block text-xs font-extrabold">{a.label}</span>
                <span className="mt-0.5 block text-[11px] text-quiet">{a.hint}</span>
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-faint transition group-hover:translate-x-0.5 group-hover:text-body" />
            </button>
          ))}
        </div>

        <div className="mt-6 rounded-(--radius-md) border border-edge bg-surface2 p-4">
          <p className="text-xs font-extrabold uppercase tracking-wider text-quiet">Flow Breakdown</p>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-6">
            {[
              { flow: "shop", label: "Shop", count: data.stores.filter((s) => s.flowType === "shop").length },
              { flow: "menu", label: "Menu", count: data.stores.filter((s) => s.flowType === "menu").length },
              { flow: "reorder", label: "Reorder", count: data.stores.filter((s) => s.flowType === "reorder").length },
              { flow: "pharmacy", label: "Pharmacy", count: data.stores.filter((s) => s.flowType === "pharmacy").length },
              { flow: "housing", label: "Housing", count: data.housing.length },
              { flow: "listing", label: "Listings", count: data.listings.length },
            ].map((f) => (
              <div key={f.flow} className="rounded-(--radius-sm) border border-edge bg-surface p-2.5 text-center">
                <span className="text-[11px] font-bold text-quiet">{f.label}</span>
                <p className="price text-base font-extrabold">{f.count}</p>
              </div>
            ))}
          </div>
        </div>
      </Card>
    </>
  );
}

/* ================= TAB 2: ORDER EXCEPTIONS & LIFECYCLE ================= */



