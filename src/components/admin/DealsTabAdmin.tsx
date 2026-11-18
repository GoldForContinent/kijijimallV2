"use client";

import { useState, useEffect, useMemo } from "react";
import { LayoutDashboard, ClipboardList, Bike, Receipt, BadgeCheck, Stethoscope, Layers, Flame, Boxes, Palette, Home, Search, Check, X, AlertTriangle, Clock, Phone, MessageCircle, Eye, RefreshCw, ShieldCheck, TrendingUp, MapPin, Plus, Trash2, Star, ChevronRight, ChevronDown, DollarSign, Inbox, Store as StoreIcon, CheckCircle2, XCircle, AlertCircle, CreditCard, Building, ChefHat, RotateCcw, CalendarCheck, Timer, Download, FileText, Users, HandCoins } from "lucide-react";
import { cn, ksh, timeAgo } from "@/lib/utils";
import { Button, Card, Chip, EmptyState, Field, Notice, Skeleton, SkeletonCircle, SkeletonText, inputCls } from "@/components/ui";
import type { AData, AStore, AHousing, AViewingRequest, AKitchenOrder, AOrder, AConsultation, AListing, ARider } from "./adminTypes";
import { Tile, PanelHead, Input, ColorInput, IconBtn } from "./adminShared";


export function DealsTabAdmin({ data, act }: { data: AData; act: (a: string, p?: Record<string, unknown>) => Promise<boolean> }) {
  const dealStores = data.stores.filter((s) => data.deals.some((d) => d.storeName === s.name));

  return (
    <>
    <Card className="p-5">
      <PanelHead
        title="Fair Deal Rotation"
        sub="Control how often a store appears in the homepage hot-deal shuffle. This does not affect the store directory or search."
      />
      <div className="mt-4 grid gap-2 md:grid-cols-2">
        {dealStores.map((s) => (
          <div key={s.id} className="flex items-center justify-between gap-3 rounded-(--radius-md) border border-edge p-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-extrabold">{s.name}</p>
              <p className="text-[11px] text-quiet">Deal traffic {s.dealWeight}%</p>
            </div>
            <div className="flex shrink-0 gap-1">
              {[100, 40, 0].map((weight) => (
                <button
                  key={weight}
                  onClick={() => act("storeDealWeight", { id: s.id, weight })}
                  className={cn(
                    "tap rounded-full px-2.5 py-1 text-[10px] font-extrabold transition",
                    s.dealWeight === weight ? "bg-ink text-white" : "bg-mist text-quiet hover:text-body"
                  )}
                >
                  {weight === 0 ? "Pause" : `${weight}%`}
                </button>
              ))}
            </div>
          </div>
        ))}
        {dealStores.length === 0 && <p className="text-sm text-quiet">No live deals to balance yet.</p>}
      </div>
    </Card>

    <Card className="p-5">
      <PanelHead
        title="Live Deals Curation"
        sub="Vendors submit flash discounts. Feature the best offers across the deals page and homepage rotation."
      />
      <ul className="mt-4 space-y-2">
        {data.deals.map((d) => (
          <li key={d.id} className="flex items-center justify-between gap-3 rounded-(--radius-md) border border-edge p-3.5">
            <div className="min-w-0">
              <p className="truncate text-sm font-extrabold">
                {d.productName} <span className="font-normal text-quiet">Â· {d.storeName}</span>
              </p>
              <p className="mt-0.5 text-xs text-quiet">
                <span className="price font-bold" style={{ color: "var(--km-accent)" }}>
                  {ksh(d.price)}
                </span>
                {" Â· "}
                {d.sold}/{d.stockLimit} claimed Â· ends {timeAgo(d.endsAt).replace("ago", "from now")}
              </p>
            </div>
            <button
              onClick={() => act("dealFeature", { id: d.id })}
              className={cn(
                "tap flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-extrabold transition",
                d.isFeatured
                  ? "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"
                  : "bg-mist text-quiet"
              )}
            >
              <Star className={cn("h-3.5 w-3.5", d.isFeatured && "fill-amber-400 text-amber-400")} />
              {d.isFeatured ? "Featured" : "Feature"}
            </button>
          </li>
        ))}
        {data.deals.length === 0 && <li className="text-sm text-quiet">No live deals right now.</li>}
      </ul>
    </Card>
    </>
  );
}

/* ================= TAB 10: CATALOG (ZONES & FLOWS) ================= */



