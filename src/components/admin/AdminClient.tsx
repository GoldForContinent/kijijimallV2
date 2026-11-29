"use client";

import { useState } from "react";
import type React from "react";
import {
  LayoutDashboard, ClipboardList, Bike, Receipt, BadgeCheck, Stethoscope, Layers, Flame, Boxes, Palette, Home,
  Search, Check, X, AlertTriangle, Clock, Phone, MessageCircle, Eye, RefreshCw, ShieldCheck, TrendingUp, MapPin,
  Plus, Trash2, Star, ChevronRight, ChevronDown, DollarSign, Inbox, Store as StoreIcon, CheckCircle2, XCircle,
  AlertCircle, CreditCard, Building, ChefHat, RotateCcw, CalendarCheck, Timer, Download, FileText, Users, HandCoins,
} from "lucide-react";
import { cn, ksh, timeAgo } from "@/lib/utils";
import { useKeyboardShortcuts } from "@/lib/keyboard";
import { Button, Card, Chip, EmptyState, Field, Notice, Skeleton, SkeletonCircle, SkeletonText, inputCls } from "@/components/ui";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { UsersTab } from "@/components/admin/UsersTab";
import { VendorFeesTab } from "@/components/admin/VendorFeesTab";
import { useAdminData } from "@/components/admin/useAdminData";
import { OverviewTab } from "@/components/admin/OverviewTab";
import { OrdersTab } from "@/components/admin/OrdersTab";
import { AuditLogTab } from "@/components/admin/AuditLogTab";
import { VerticalsTab } from "@/components/admin/VerticalsTab";
import { RidersTab } from "@/components/admin/RidersTab";
import { FinanceTab } from "@/components/admin/FinanceTab";
import { MonetizationTab } from "@/components/admin/MonetizationTab";
import { VerifyTab } from "@/components/admin/VerifyTab";
import { PharmacyTab } from "@/components/admin/PharmacyTab";
import { CommunityTab } from "@/components/admin/CommunityTab";
import { MarketplaceCategoriesTab } from "@/components/admin/MarketplaceCategoriesTab";
import { DealsTabAdmin } from "@/components/admin/DealsTabAdmin";
import { CatalogTab } from "@/components/admin/CatalogTab";
import { BrandTab } from "@/components/admin/BrandTab";
import { HomepageTab } from "@/components/admin/HomepageTab";
import { Tile, PanelHead, Input, ColorInput, IconBtn } from "@/components/admin/adminShared";
export * from "@/components/admin/adminTypes";
import type { AData } from "@/components/admin/adminTypes";

interface NavItem {
  key: string;
  label: string;
  icon: React.ReactNode;
  blurb: string;
  badge?: (d: AData) => number;
}

interface NavGroup {
  label: string;
  items: NavItem[];
}

const NAV: NavGroup[] = [
  {
    label: "People & Accounts",
    items: [
      {
        key: "users",
        label: "Users & Roles",
        icon: <Users className="h-4 w-4" />,
        blurb: "Every account on the platform. Search, verify, suspend, and edit the people behind the orders.",
      },
    ],
  },
  {
    label: "Operations & Fleet",
    items: [
      {
        key: "overview",
        label: "Overview",
        icon: <LayoutDashboard className="h-4 w-4" />,
        blurb: "Live pulse of PataKaribu: stores, orders, verification queue, and fleet.",
      },
      {
        key: "orders",
        label: "Order Exceptions",
        icon: <ClipboardList className="h-4 w-4" />,
        blurb: "Live order book across all 6 flows, rider assignment, and Emergency OTP Overrides.",
        badge: (d) => d.stats.activeOrders,
      },
      {
        key: "verticals",
        label: "Vertical Hubs & SLAs",
        icon: <ChefHat className="h-4 w-4" />,
        blurb: "Kitchen prep SLAs, housing viewing requests desk, and refill assets.",
        badge: (d) => d.stats.delayedKitchenOrders + d.stats.pendingViewings,
      },
      {
        key: "riders",
        label: "Boda Fleet & COD",
        icon: <Bike className="h-4 w-4" />,
        blurb: "Track riders and cash-on-delivery collections.",
        badge: (d) => d.riders.filter((r) => r.codDue > 0).length,
      },
      {
        key: "finance",
        label: "Ledger & Payouts",
        icon: <Receipt className="h-4 w-4" />,
        blurb: "Platform commission split, M-Pesa vs COD split, and vendor payout queue.",
      },
      {
        key: "monetization",
        label: "Store Monetization",
        icon: <Receipt className="h-4 w-4" />,
        blurb: "Negotiated plan per shop: markup, commission, subscription, lead fee, or free. Change plans each month without code.",
      },
      {
        key: "vendorFees",
        label: "Vendor Fees & Agreements",
        icon: <HandCoins className="h-4 w-4" />,
        blurb: "What each vendor earned the platform, day by day, what they still owe, and who has signed the agreement.",
      },
    ],
  },
  {
    label: "Trust & Verification",
    items: [
      {
        key: "verify",
        label: "Store & House Queue",
        icon: <BadgeCheck className="h-4 w-4" />,
        blurb: "Approve vendor signups and verify landlord property listings.",
        badge: (d) => d.stats.pendingStores + d.stats.pendingHouses,
      },
      {
        key: "pharmacy",
        label: "Pharmacy & Rx Desk",
        icon: <Stethoscope className="h-4 w-4" />,
        blurb: "Consultation inbox, prescription script inspections, and dispensing oversight.",
        badge: (d) => d.stats.pendingConsults,
      },
      {
        key: "community",
        label: "Community & Services",
        icon: <Layers className="h-4 w-4" />,
        blurb: "Marketplace listings and fundi/service inquiries moderation.",
      },
      {
        key: "audit",
        label: "Audit Log",
        icon: <FileText className="h-4 w-4" />,
        blurb: "Tamper-evident log of admin actions: status changes, verifications, and overrides.",
        badge: (d) => d.auditLogs.length,
      },
    ],
  },
  {
    label: "Storefront & Config",
    items: [
      {
        key: "deals",
        label: "Hot Deals",
        icon: <Flame className="h-4 w-4" />,
        blurb: "Feature the strongest vendor discounts on the homepage banner carousel.",
      },
      {
        key: "marketplaceCategories",
        label: "Marketplace Categories",
        icon: <Layers className="h-4 w-4" />,
        blurb: "Add and arrange main categories, subcategories and deeper levels without a code change. Set the filters each category offers.",
      },
      {
        key: "catalog",
        label: "Zones & Types",
        icon: <Boxes className="h-4 w-4" />,
        blurb: "Add expansion zones and toggle which business trades are live with flow contracts.",
      },
      {
        key: "brand",
        label: "Brand & Theme",
        icon: <Palette className="h-4 w-4" />,
        blurb: "Site name, brand palette, M-Pesa till, commission rate, and corner radius.",
      },
      {
        key: "homepage",
        label: "Homepage Builder",
        icon: <Home className="h-4 w-4" />,
        blurb: "Reorder homepage sections and schedule zone-specific promotional banners.",
      },
    ],
  },
];

const ALL_ITEMS = NAV.flatMap((g) => g.items);

/* ================= MAIN COMPONENT ================= */

export function AdminClient({ adminName, adminId }: { adminName: string; adminId: number }) {
  const [tab, setTab] = useState("overview");
  const [page, setPage] = useState(1);
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const { data, err, setErr, refreshing, refresh, act } = useAdminData<AData>(page, dateFrom, dateTo);

  useKeyboardShortcuts({
    onRefresh: refresh,
    onTab: (key) => {
      const map: Record<string, string> = {
        "1": "overview",
        "2": "orders",
        "3": "verticals",
        "4": "riders",
        "5": "finance",
        "6": "verify",
        "7": "pharmacy",
        "8": "community",
        "9": "audit",
        "0": "deals",
      };
      const target = map[key];
      if (target) setTab(target);
    },
  });

  const active = ALL_ITEMS.find((i) => i.key === tab) ?? ALL_ITEMS[0];

  return (
    <div className="mx-auto max-w-7xl px-4 pb-12">
      {/* ---------- console topbar ---------- */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span
            className="flex h-11 w-11 items-center justify-center rounded-(--radius-md) text-white shadow-sm"
            style={{ background: "var(--km-primary)" }}
          >
            <ShieldCheck className="h-5.5 w-5.5" />
          </span>
          <div>
            <p className="eyebrow mb-0.5">Operations Command Center</p>
            <h1 className="font-display text-xl font-extrabold tracking-tight md:text-2xl">Platform Admin</h1>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="hidden items-center gap-1.5 rounded-full border border-edge bg-surface px-3 py-1.5 text-[11px] font-extrabold text-quiet sm:flex">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            Super Admin · {adminName}
          </span>
          <button
            onClick={refresh}
            disabled={refreshing}
            className="tap flex items-center gap-1.5 rounded-full border border-edge bg-surface px-3.5 py-2 text-xs font-bold text-body transition hover:border-(--km-primary)/40 hover:shadow-xs disabled:opacity-60"
          >
            <RefreshCw className={cn("h-3.5 w-3.5", refreshing && "anim-spin")} />
            <span className="hidden sm:inline">Sync Data</span>
          </button>
        </div>
      </div>

      {err && !data ? (
        <Notice icon={<AlertCircle className="h-4 w-4" />} className="mt-6">
          {err}
        </Notice>
      ) : !data ? (
        <div className="mt-16 flex flex-col items-center justify-center gap-4 p-6">
          <SkeletonCircle className="mx-auto" />
          <SkeletonText lines={3} lastWidth="30%" />
          <Skeleton className="w-1/3 mx-auto h-10" />
        </div>
      ) : (
        <div className="mt-6 grid gap-6 lg:grid-cols-[250px_1fr]">
          {/* ---------- sidebar (desktop) ---------- */}
          <aside className="hidden lg:block">
            <nav className="sticky top-24 space-y-5">
              {NAV.map((group) => (
                <div key={group.label}>
                  <p className="px-3 text-[10px] font-extrabold uppercase tracking-wider text-faint">
                    {group.label}
                  </p>
                  <ul className="mt-2 space-y-0.5">
                    {group.items.map((item) => {
                      const count = item.badge?.(data) ?? 0;
                      const on = tab === item.key;
                      return (
                        <li key={item.key}>
                          <button
                            onClick={() => setTab(item.key)}
                            aria-current={on ? "page" : undefined}
                            className={cn(
                              "tap group flex w-full items-center gap-2.5 rounded-(--radius-md) px-3 py-2 text-sm font-bold transition",
                              on
                                ? "bg-surface text-body shadow-xs ring-1 ring-edge"
                                : "text-quiet hover:bg-surface/70 hover:text-body"
                            )}
                          >
                            <span
                              className={cn("shrink-0 transition", on ? "" : "text-faint group-hover:text-quiet")}
                              style={on ? { color: "var(--km-primary)" } : undefined}
                            >
                              {item.icon}
                            </span>
                            <span className="flex-1 text-left text-xs font-extrabold">{item.label}</span>
                            {count > 0 && (
                              <span
                                className="price shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-extrabold text-white"
                                style={{ background: "var(--km-accent)" }}
                              >
                                {count}
                              </span>
                            )}
                            {on && <ChevronRight className="h-3.5 w-3.5 shrink-0 text-faint" />}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </nav>
          </aside>

          {/* ---------- main ---------- */}
          <div className="min-w-0">
            {/* mobile navigation scroller */}
            <div className="no-scrollbar -mx-4 mb-4 flex gap-1.5 overflow-x-auto px-4 lg:hidden">
              {ALL_ITEMS.map((item) => {
                const count = item.badge?.(data) ?? 0;
                return (
                  <Chip
                    key={item.key}
                    active={tab === item.key}
                    onClick={() => setTab(item.key)}
                    className="flex items-center gap-1.5 text-xs font-bold"
                  >
                    {item.icon} {item.label}
                    {count > 0 && (
                      <span
                        className="price ml-0.5 rounded-full px-1.5 text-[10px] font-extrabold text-white"
                        style={{ background: "var(--km-accent)" }}
                      >
                        {count}
                      </span>
                    )}
                  </Chip>
                );
              })}
            </div>

            {err && (
              <Notice icon={<AlertCircle className="h-4 w-4" />} className="mb-4">
                {err}
              </Notice>
            )}

            {/* Contextual page header */}
            <div className="mb-4 hidden items-start justify-between gap-4 lg:flex">
              <div className="min-w-0">
                <h2 className="font-display text-lg font-extrabold tracking-tight">{active.label}</h2>
                <p className="mt-0.5 max-w-2xl text-xs leading-relaxed text-quiet">{active.blurb}</p>
              </div>
            </div>

            {/* KPI strip */}
            {(tab === "overview" || tab === "orders" || tab === "riders" || tab === "finance" || tab === "verify" || tab === "verticals") && (
              <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <Tile
                  icon={<StoreIcon className="h-4 w-4" />}
                  label="Stores"
                  value={String(data.stats.stores)}
                  sub={`${data.zones.length} active zone${data.zones.length === 1 ? "" : "s"}`}
                />
                <Tile
                  icon={<Inbox className="h-4 w-4" />}
                  label="Review Queue"
                  value={String(data.stats.pendingStores + data.stats.pendingHouses + data.stats.pendingViewings)}
                  sub={`${data.stats.pendingStores} stores · ${data.stats.pendingHouses} houses · ${data.stats.pendingViewings} viewings`}
                  hot={data.stats.pendingStores + data.stats.pendingHouses + data.stats.pendingViewings > 0}
                />
                <Tile
                  icon={<ChefHat className="h-4 w-4" />}
                  label="Kitchen Tickets"
                  value={String(data.kitchenOrders.length)}
                  sub={data.stats.delayedKitchenOrders > 0 ? `${data.stats.delayedKitchenOrders} delayed tickets` : "All on schedule"}
                  hot={data.stats.delayedKitchenOrders > 0}
                />
                <Tile
                  icon={<TrendingUp className="h-4 w-4" />}
                  label="Delivered GMV"
                  value={ksh(data.finance.gmv)}
                  sub={`KES ${data.finance.platformCommission} commission`}
                  accent
                />
              </div>
            )}

            <div className="space-y-4">
              {tab === "users" && <ErrorBoundary fallback={<div className="h-64 flex items-center justify-center text-quiet">Users tab temporarily unavailable.</div>}><UsersTab adminId={adminId} act={act} /></ErrorBoundary>}
              {tab === "overview" && <ErrorBoundary fallback={<div className="h-64 flex items-center justify-center text-quiet">Overview temporarily unavailable.</div>}><OverviewTab data={data} go={setTab} /></ErrorBoundary>}
              {tab === "orders" && <ErrorBoundary fallback={<div className="h-64 flex items-center justify-center text-quiet">Orders tab temporarily unavailable.</div>}><OrdersTab data={data} act={act} page={page} setPage={setPage} pagination={data.pagination} dateFrom={dateFrom} setDateFrom={setDateFrom} dateTo={dateTo} setDateTo={setDateTo} /></ErrorBoundary>}
              {tab === "verticals" && <ErrorBoundary fallback={<div className="h-64 flex items-center justify-center text-quiet">Verticals tab temporarily unavailable.</div>}><VerticalsTab data={data} act={act} /></ErrorBoundary>}
              {tab === "riders" && <ErrorBoundary fallback={<div className="h-64 flex items-center justify-center text-quiet">Riders tab temporarily unavailable.</div>}><RidersTab data={data} act={act} /></ErrorBoundary>}
              {tab === "finance" && <ErrorBoundary fallback={<div className="h-64 flex items-center justify-center text-quiet">Finance tab temporarily unavailable.</div>}><FinanceTab data={data} act={act} /></ErrorBoundary>}
              {tab === "monetization" && <ErrorBoundary fallback={<div className="h-64 flex items-center justify-center text-quiet">Monetization tab temporarily unavailable.</div>}><MonetizationTab data={data} act={act} /></ErrorBoundary>}
              {tab === "vendorFees" && <ErrorBoundary fallback={<div className="h-64 flex items-center justify-center text-quiet">Vendor fees temporarily unavailable.</div>}><VendorFeesTab act={act} /></ErrorBoundary>}
              {tab === "verify" && <ErrorBoundary fallback={<div className="h-64 flex items-center justify-center text-quiet">Verify tab temporarily unavailable.</div>}><VerifyTab data={data} act={act} /></ErrorBoundary>}
              {tab === "pharmacy" && <ErrorBoundary fallback={<div className="h-64 flex items-center justify-center text-quiet">Pharmacy tab temporarily unavailable.</div>}><PharmacyTab data={data} act={act} /></ErrorBoundary>}
              {tab === "community" && <ErrorBoundary fallback={<div className="h-64 flex items-center justify-center text-quiet">Community tab temporarily unavailable.</div>}><CommunityTab data={data} act={act} /></ErrorBoundary>}
              {tab === "marketplaceCategories" && <ErrorBoundary fallback={<div className="h-64 flex items-center justify-center text-quiet">Category manager temporarily unavailable.</div>}><MarketplaceCategoriesTab data={data} act={act} /></ErrorBoundary>}
              {tab === "audit" && <ErrorBoundary fallback={<div className="h-64 flex items-center justify-center text-quiet">Audit log temporarily unavailable.</div>}><AuditLogTab data={data} /></ErrorBoundary>}
              {tab === "deals" && <ErrorBoundary fallback={<div className="h-64 flex items-center justify-center text-quiet">Deals tab temporarily unavailable.</div>}><DealsTabAdmin data={data} act={act} /></ErrorBoundary>}
              {tab === "catalog" && <CatalogTab data={data} act={act} />}
              {tab === "brand" && <BrandTab data={data} act={act} />}
              {tab === "homepage" && <HomepageTab data={data} act={act} />}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

