"use client";

import { useState, useEffect, useMemo } from "react";
import { LayoutDashboard, ClipboardList, Bike, Receipt, BadgeCheck, Stethoscope, Layers, Flame, Boxes, Palette, Home, Search, Check, X, AlertTriangle, Clock, Phone, MessageCircle, Eye, RefreshCw, ShieldCheck, TrendingUp, MapPin, Plus, Trash2, Star, ChevronRight, ChevronDown, DollarSign, Inbox, Store as StoreIcon, CheckCircle2, XCircle, AlertCircle, CreditCard, Building, ChefHat, RotateCcw, CalendarCheck, Timer, Download, FileText, Users, HandCoins } from "lucide-react";
import { cn, ksh, timeAgo } from "@/lib/utils";
import { Button, Card, Chip, EmptyState, Field, Notice, Skeleton, SkeletonCircle, SkeletonText, inputCls } from "@/components/ui";
import type { AData, AStore, AHousing, AViewingRequest, AKitchenOrder, AOrder, AConsultation, AListing, ARider } from "./adminTypes";
import { Tile, PanelHead, Input, ColorInput, IconBtn } from "./adminShared";


export function CatalogTab({ data, act }: { data: AData; act: (a: string, p?: Record<string, unknown>) => Promise<boolean> }) {
  const [zoneName, setZoneName] = useState("");
  const [zoneCountyId, setZoneCountyId] = useState("");

  useEffect(() => {
    if (!zoneCountyId && data.counties.length > 0) {
      setZoneCountyId(String(data.counties[0].id));
    }
  }, [data.counties, zoneCountyId]);

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Card className="p-5">
        <PanelHead
          title="Business Types & Flow Contracts"
          sub="Every business type is pinned to one flow contract. Minimarts use shop; cafes use menu; water uses reorder."
        />
        <ul className="mt-3.5 space-y-2 max-h-[600px] overflow-y-auto pr-1">
          {data.types.map((t) => (
            <li
              key={t.id}
              className={cn(
                "rounded-(--radius-md) border p-3",
                t.isActive ? "border-edge" : "border-dashed border-line2 opacity-60"
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-extrabold">
                  {t.name}{" "}
                  <span className="ml-1 rounded-full bg-mist px-2 py-0.5 text-[10px] font-bold text-quiet">
                    {t.flowType} flow
                  </span>
                </p>
                <button
                  onClick={() => act("typeToggle", { id: t.id })}
                  className={cn(
                    "tap shrink-0 rounded-full px-3 py-1 text-[11px] font-extrabold transition",
                    t.isActive
                      ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                      : "bg-mist text-quiet"
                  )}
                >
                  {t.isActive ? "Active" : "Hidden"}
                </button>
              </div>
              <p className="mt-1 text-[11px] text-quiet">
                {t.count} active stores
                {t.starters.length > 0 && <> Â· starters: {t.starters.slice(0, 3).join(", ")}â€¦</>}
              </p>
            </li>
          ))}
        </ul>
      </Card>

      <Card className="p-5">
        <PanelHead
          title="Operational Expansion Zones"
          sub="Hyperlocal zoning for boda delivery radii. Adding a new neighbourhood is a single entry."
        />
        <ul className="mt-3.5 space-y-2">
          {data.zones.map((z) => (
            <li key={z.id} className="flex items-center justify-between gap-2 rounded-(--radius-md) border border-edge p-3.5">
              <div className="flex items-center gap-2.5">
                <MapPin className="h-4 w-4 shrink-0 text-(--km-primary)" />
                <div>
                  <p className="text-sm font-extrabold">{z.name}</p>
                  <p className="text-[11px] text-quiet">
                    {z.countyName} · {z.storeCount} stores · /{z.slug}
                  </p>
                </div>
              </div>
              <span className="shrink-0 rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-extrabold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                Live Zone
              </span>
            </li>
          ))}
        </ul>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (zoneName.trim().length < 2 || !zoneCountyId) return;
            const ok = await act("zoneAdd", {
              name: zoneName.trim(),
              countyId: Number(zoneCountyId),
            });
            if (ok) setZoneName("");
          }}
          className="mt-4 flex gap-2"
        >
          <select
            value={zoneCountyId}
            onChange={(e) => setZoneCountyId(e.target.value)}
            className="admin-in"
            aria-label="County for the new zone"
            required
          >
            <option value="">County…</option>
            {data.counties.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          <input
            value={zoneName}
            onChange={(e) => setZoneName(e.target.value)}
            placeholder="Next zone name (e.g. Kibosho)"
            className="admin-in flex-1"
          />
          <Button type="submit">Add Zone</Button>
        </form>
      </Card>
    </div>
  );
}

/* ================= TAB 11: BRAND & THEME ================= */



