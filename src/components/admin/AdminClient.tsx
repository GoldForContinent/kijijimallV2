"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  LayoutDashboard,
  ClipboardList,
  Bike,
  Receipt,
  BadgeCheck,
  Stethoscope,
  Layers,
  Flame,
  Boxes,
  Palette,
  Home,
  Search,
  Check,
  X,
  AlertTriangle,
  Clock,
  Phone,
  MessageCircle,
  Eye,
  RefreshCw,
  ShieldCheck,
  TrendingUp,
  MapPin,
  Plus,
  Trash2,
  Star,
  ChevronRight,
  ChevronDown,
  DollarSign,
  Inbox,
  Store as StoreIcon,
  CheckCircle2,
  XCircle,
  AlertCircle,
  CreditCard,
  Building,
  ChefHat,
  RotateCcw,
  CalendarCheck,
  Timer,
  Download,
  FileText,
  Users,
  HandCoins,
} from "lucide-react";
import { cn, ksh, timeAgo } from "@/lib/utils";
import { useKeyboardShortcuts } from "@/lib/keyboard";
import { Button, Card, Chip, EmptyState, Field, Notice, Skeleton, SkeletonCircle, SkeletonText, inputCls } from "@/components/ui";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { UsersTab } from "@/components/admin/UsersTab";
import { VendorFeesTab } from "@/components/admin/VendorFeesTab";

/* ================= TYPES ================= */

export interface AStore {
  id: number;
  name: string;
  slug: string;
  tagline: string;
  description: string;
  cover: string;
  phone: string;
  isVerified: boolean;
  status: "pending" | "approved" | "rejected";
  badge: string;
  businessTypeId: number;
  typeName: string;
  flowType: string;
  zoneId: number;
  zoneName: string;
  deliveryFee: number;
  minOrder: number;
  prepMinutes: number;
  rating: number;
  reviewCount: number;
  isOpen: boolean;
  ownerName: string;
  ownerPhone: string;
  createdAt: string;
  monetization?: {
    plan: string;
    markupPercent: number;
    markupFloorKes: number;
    markupCapKes: number;
    commissionPercent: number;
    subscriptionKes: number;
    subscriptionItemLimit: number;
    bookingFeeKes: number;
    planActiveFrom: string | null;
    planActiveUntil: string | null;
    planNotes: string;
  };
}

export interface AHousing {
  id: number;
  title: string;
  description: string;
  image: string;
  photos: { id: number; image: string; caption: string }[];
  rent: number;
  deposit: number;
  bedrooms: number;
  bathrooms: number;
  amenities: string[];
  address: string;
  zoneId: number;
  zoneName: string;
  landlordName: string;
  landlordPhone: string;
  status: "pending" | "verified" | "rejected";
  createdAt: string;
}

export interface AViewingRequest {
  id: number;
  housingId: number;
  housingTitle: string;
  landlordName: string;
  landlordPhone: string;
  address: string;
  rent: number;
  name: string;
  phone: string;
  preferredDate: string;
  message: string;
  status: string;
  createdAt: string;
}

export interface AKitchenOrder {
  id: number;
  orderNo: string;
  storeId: number;
  storeName: string;
  storeIsOpen: boolean;
  customerName: string;
  customerPhone: string;
  items: { name: string; qty: number; options?: string }[];
  total: number;
  status: string;
  prepMinutes: number;
  elapsedMinutes: number;
  isDelayed: boolean;
  delayedMinutes: number;
  createdAt: string;
}

export interface AOrder {
  id: number;
  orderNo: string;
  zoneId: number;
  zoneName: string;
  storeId: number;
  storeName: string;
  flowType: string;
  customerName: string;
  customerPhone: string;
  address: string;
  notes: string;
  items: {
    productId: number;
    dealId?: number;
    name: string;
    image?: string;
    price: number;
    qty: number;
    options?: string;
    storeId: number;
    storeSlug: string;
    storeName: string;
  }[];
  subtotal: number;
  deliveryFee: number;
  total: number;
  paymentMethod: string;
  paymentStatus: string;
  status: string;
  deliveryOtp: string;
  riderId: number | null;
  riderName: string;
  riderPhone: string;
  statusLog: { status: string; at: string; note?: string }[];
  createdAt: string;
  updatedAt: string;
}

export interface AConsultation {
  id: number;
  storeId: number;
  storeName: string;
  ref: string;
  kind: "consult" | "prescription";
  customerName: string;
  customerPhone: string;
  symptoms: string;
  prescriptionImage: string;
  status: "pending" | "approved" | "rejected" | "dispensed";
  pharmacistNote: string;
  items: unknown[];
  orderId: number | null;
  createdAt: string;
}

export interface AListing {
  id: number;
  title: string;
  description: string;
  price: number;
  kind: "item" | "service";
  category: string;
  condition: string;
  image: string;
  rateNote: string;
  zoneId: number;
  zoneName: string;
  sellerName: string;
  sellerPhone: string;
  sellerUserId: number | null;
  sellerNameFromAccount: string;
  sellerPhoneFromAccount: string;
  isNegotiable: boolean;
  isActive: boolean;
  isSold: boolean;
  createdAt: string;
}

export interface ARider {
  id: number;
  name: string;
  phone: string;
  zoneId: number;
  zoneName: string;
  isActive: boolean;
  jobsCount: number;
  activeJobs: number;
  completedJobs: number;
  codCollected: number;
  codSettled: number;
  codDue: number;
  userId?: number | null;
}

export interface AFinance {
  commissionRate: number;
  gmv: number;
  deliveryFees: number;
  platformCommission: number;
  vendorNet: number;
  mpesaTotal: number;
  codTotal: number;
  storeLedger: {
    storeId: number;
    storeName: string;
    flowType: string;
    orderCount: number;
    grossSales: number;
    commission: number;
    netPayout: number;
    payoutStatus: string;
  }[];
}

export interface AData {
  stats: {
    stores: number;
    pending: number;
    pendingStores: number;
    pendingHouses: number;
    pendingConsults: number;
    pendingViewings: number;
    delayedKitchenOrders: number;
    activeOrders: number;
    orders: number;
    revenue: number;
    listings: number;
    houses: number;
    riders: number;
  };
  settings: {
    siteName: string;
    tagline: string;
    whatsapp: string;
    primary: string;
    accent: string;
    radius: string;
    commission: number;
    mpesaTill: string;
    footerNote: string;
  };
  banners: {
    id: number;
    title: string;
    subtitle: string;
    ctaText: string;
    ctaLink: string;
    image: string;
    isActive: boolean;
    endsAt: string;
  }[];
  sections: { key: string; label: string; isEnabled: boolean; sortOrder: number }[];
  stores: AStore[];
  pendingStores: { id: number; name: string; tagline: string; phone: string; typeName: string; flowType?: string; createdAt: string }[];
  housing: AHousing[];
  pendingHouses: { id: number; title: string; rent: number; landlordName: string; landlordPhone: string; address: string; createdAt: string }[];
  viewingRequests: AViewingRequest[];
  kitchenOrders: AKitchenOrder[];
  deals: { id: number; productName: string; storeName: string; price: number; stockLimit: number; sold: number; isFeatured: boolean; endsAt: string }[];
  orders: AOrder[];
  consultations: AConsultation[];
  listings: AListing[];
  riders: ARider[];
  finance: AFinance;
  types: { id: number; name: string; slug: string; flowType: string; isActive: boolean; count: number; starters: string[] }[];
  zones: { id: number; name: string; slug: string; isActive: boolean; storeCount: number }[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
  auditLogs: Array<{ at: string; actor: string; action: string; target: string; targetId: number | null; meta: Record<string, unknown> }>;
}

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
        blurb: "Every account on the platform — search, verify, suspend, and edit the people behind the orders.",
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
        blurb: "Live pulse of KijijiMall — stores, orders, verification queue, and fleet.",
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
        blurb: "Active delivery fleet and real-time Cash On Delivery (COD) debt custody tracking.",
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
        blurb: "Negotiated plan per shop — markup, commission, subscription, lead fee, or free. Toggle monthly without code.",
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
        blurb: "Tamper-evident log of admin actions — status changes, verifications, overrides.",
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
  const [data, setData] = useState<AData | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [tab, setTab] = useState("overview");
  const [page, setPage] = useState(1);
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const router = useRouter();

  const load = useCallback(async () => {
    const url = new URL(`/api/admin?t=${Date.now()}`, window.location.origin);
    url.searchParams.set("page", String(page));
    if (dateFrom) url.searchParams.set("dateFrom", dateFrom);
    if (dateTo) url.searchParams.set("dateTo", dateTo);
    const res = await fetch(url.toString(), { cache: "no-store" });
    return res.json();
  }, [page, dateFrom, dateTo]);

  useEffect(() => {
    let cancelled = false;
    load().then((json) => {
      if (cancelled) return;
      if (!json.ok) {
        setErr(json.error ?? "Could not load admin data");
        return;
      }
      setData(json.data);
      setErr(null);
    });
    return () => { cancelled = true; };
  }, [load]);

  const refresh = async () => {
    setRefreshing(true);
    const json = await load();
    if (!json.ok) {
      setErr(json.error ?? "Could not load admin data");
    } else {
      setData(json.data);
      setErr(null);
    }
    setRefreshing(false);
  };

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

  const act = async (action: string, payload: Record<string, unknown> = {}, refreshAll = true) => {
    const res = await fetch("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, ...payload }),
    });
    const json = await res.json();
    if (!json.ok) {
      setErr(json.error ?? "Action failed");
      setTimeout(() => setErr(null), 3500);
      return false;
    }
    if (refreshAll) {
      const data = await load();
      if (!data.ok) {
        setErr(data.error ?? "Could not load admin data");
        return false;
      }
      setData(data.data);
      setErr(null);
    }
    if (action === "saveSettings") router.refresh();
    return true;
  };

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

/* ================= TAB 1: OVERVIEW ================= */

function OverviewTab({ data, go }: { data: AData; go: (k: string) => void }) {
  const quickActions = [
    {
      key: "verify",
      label: "Store & House Queue",
      value: data.stats.pendingStores + data.stats.pendingHouses,
      hint: `${data.stats.pendingStores} stores · ${data.stats.pendingHouses} houses`,
      icon: <BadgeCheck className="h-4 w-4" />,
      hot: data.stats.pendingStores + data.stats.pendingHouses > 0,
    },
    {
      key: "verticals",
      label: "Vertical Hubs & SLAs",
      value: `${data.stats.delayedKitchenOrders} delayed`,
      hint: `${data.kitchenOrders.length} tickets · ${data.stats.pendingViewings} viewings`,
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

function OrdersTab({
  data,
  act,
  page,
  setPage,
  pagination,
  dateFrom,
  setDateFrom,
  dateTo,
  setDateTo,
}: {
  data: AData;
  act: (a: string, p?: Record<string, unknown>) => Promise<boolean>;
  page: number;
  setPage: (p: number) => void;
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
  dateFrom: string;
  setDateFrom: (v: string) => void;
  dateTo: string;
  setDateTo: (v: string) => void;
}) {
  const [filter, setFilter] = useState("all");
  const [flowFilter, setFlowFilter] = useState("all");
  const [zoneFilter, setZoneFilter] = useState("all");
  const [riderFilter, setRiderFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [inspectId, setInspectId] = useState<number | null>(null);
  const [overrideModal, setOverrideModal] = useState<AOrder | null>(null);
  const [overrideReason, setOverrideReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [bulkStatus, setBulkStatus] = useState<"accepted" | "preparing" | "ready" | "on_the_way" | "delivered" | "cancelled">("ready");

  useKeyboardShortcuts({
    onCloseModal: () => {
      setInspectId(null);
      setOverrideModal(null);
    },
  });

  const toggleSelect = (id: number, checked: boolean) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  };

  const handleBulkApply = async () => {
    if (selected.size === 0) return;
    setBusy(true);
    for (const id of selected) {
      await act("orderStatus", { id, status: bulkStatus, note: `Bulk status change to ${bulkStatus}` });
    }
    setSelected(new Set());
    setBusy(false);
  };

  const list = data.orders.filter((o) => {
    if (filter !== "all" && o.status !== filter) return false;
    if (flowFilter !== "all" && o.flowType !== flowFilter) return false;
    if (zoneFilter !== "all" && String(o.zoneId) !== zoneFilter) return false;
    if (riderFilter === "unassigned" && o.riderId) return false;
    if (riderFilter !== "all" && riderFilter !== "unassigned" && String(o.riderId) !== riderFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      const matchNo = o.orderNo.toLowerCase().includes(q);
      const matchCust = o.customerName.toLowerCase().includes(q) || o.customerPhone.includes(q);
      const matchStore = o.storeName.toLowerCase().includes(q);
      if (!matchNo && !matchCust && !matchStore) return false;
    }
    return true;
  });

  const selectAll = (checked: boolean) => {
    setSelected(checked ? new Set(list.map((o) => o.id)) : new Set());
  };

  const statuses = ["all", "placed", "accepted", "preparing", "ready", "on_the_way", "delivered", "cancelled", "rejected"];
  const flows = ["all", "shop", "menu", "reorder", "pharmacy"];

  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PanelHead
          title="Order Exceptions & Dispatch Desk"
          sub="Live order state machine across all 6 flows. Manage rider assignments and emergency OTP delivery overrides."
        />
        <div className="flex flex-wrap items-center gap-2">
          {/* Flow filter */}
          <select
            value={flowFilter}
            onChange={(e) => setFlowFilter(e.target.value)}
            className="rounded-full border border-edge bg-surface2 px-3 py-1.5 text-xs font-bold outline-none"
          >
            {flows.map((f) => (
              <option key={f} value={f}>
                {f === "all" ? "All Flows" : `${f.toUpperCase()} Flow`}
              </option>
            ))}
          </select>
          {/* Status filter */}
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className="rounded-full border border-edge bg-surface2 px-3 py-1.5 text-xs font-bold outline-none"
          >
            {statuses.map((s) => (
              <option key={s} value={s}>
                {s === "all" ? "All Statuses" : s.replace("_", " ").toUpperCase()}
              </option>
            ))}
          </select>
          {/* Date range filter */}
          <div className="flex items-center gap-2">
            <label className="text-[10px] font-bold text-quiet whitespace-nowrap">From</label>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setPage(1);
              }}
              className="rounded-full border border-edge bg-surface2 px-3 py-1.5 text-[10px] font-bold outline-none"
            />
            <label className="text-[10px] font-bold text-quiet whitespace-nowrap">To</label>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value);
                setPage(1);
              }}
              className="rounded-full border border-edge bg-surface2 px-3 py-1.5 text-[10px] font-bold outline-none"
            />
            <button
              onClick={() => {
                setDateFrom("");
                setDateTo("");
                setPage(1);
              }}
              className="rounded-full border border-edge bg-surface2 px-3 py-1.5 text-[10px] font-bold text-quiet hover:bg-mist/50"
            >
              Clear
            </button>
          </div>
          <button
            onClick={() => {
              const url = new URL("/api/admin", window.location.origin);
              url.searchParams.set("export", "csv");
              if (dateFrom) url.searchParams.set("dateFrom", dateFrom);
              if (dateTo) url.searchParams.set("dateTo", dateTo);
              window.location.href = url.toString();
            }}
            className="tap flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-[10px] font-bold text-amber-700 hover:bg-amber-100 dark:border-amber-500/20 dark:bg-amber-500/5 dark:text-amber-400"
          >
            <Download className="h-3 w-3" /> Export CSV
          </button>
        </div>
      </div>

      {/* Search bar */}
      <div className="mt-3.5 flex items-center gap-2 rounded-full border border-edge bg-surface2 px-3.5 py-1.5">
        <Search className="h-4 w-4 text-faint" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by Order # (e.g. KM-8219), customer phone, or store name…"
          className="w-full bg-transparent text-xs font-medium outline-none placeholder:text-faint"
        />
        {search && (
          <button onClick={() => setSearch("")} className="text-xs text-faint hover:text-body">
            Clear
          </button>
        )}
      </div>

      {/* Order List */}
      <div className="mt-4 divide-y divide-edge">
        {list.map((o) => {
          const isInspected = inspectId === o.id;
          const isSelected = selected.has(o.id);
          return (
            <div key={o.id} className="py-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <input
                  type="checkbox"
                  checked={isSelected}
                  onChange={(e) => toggleSelect(o.id, e.target.checked)}
                  className="h-4 w-4 rounded border border-edge bg-surface2 text-emerald-600 focus:ring-emerald-500"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="price font-extrabold text-sm">{o.orderNo}</span>
                    <span className="rounded-full bg-mist px-2 py-0.5 text-[10px] font-bold text-quiet uppercase">
                      {o.flowType}
                    </span>
                    <span className="text-xs text-quiet font-medium">· {timeAgo(o.createdAt)}</span>
                  </div>
                  <p className="mt-0.5 text-xs text-body">
                    <span className="font-bold">{o.storeName}</span>
                    <span className="text-quiet"> → {o.customerName} ({o.customerPhone})</span>
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <span
                    className={cn(
                      "rounded-full px-2.5 py-1 text-[11px] font-extrabold",
                      o.status === "delivered"
                        ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                        : o.status === "placed"
                        ? "bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300"
                        : o.status === "cancelled" || o.status === "rejected"
                        ? "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300"
                        : "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300"
                    )}
                  >
                    {o.status.replace("_", " ")}
                  </span>
                  <span className="rounded-full bg-mist px-2 py-0.5 text-[10px] font-bold text-quiet uppercase">
                    {o.paymentMethod}
                  </span>
                  <span className="price font-extrabold text-sm">{ksh(o.total)}</span>
                  <Button
                    onClick={() => setInspectId(isInspected ? null : o.id)}
                    variant="outline"
                    size="sm"
                    className="!py-1 !text-[11px]"
                  >
                    {isInspected ? "Collapse" : "Inspect"}
                  </Button>
                </div>
              </div>

              {/* Collapsed Inspector Card */}
              {isInspected && (
                <div className="mt-3 rounded-(--radius-md) border border-edge bg-surface2 p-4 text-xs">
                  <div className="grid gap-4 md:grid-cols-2">
                    <div>
                      <p className="font-extrabold uppercase tracking-wider text-quiet text-[10px]">Customer & Destination</p>
                      <p className="mt-1 font-bold text-body">{o.customerName} · {o.customerPhone}</p>
                      <p className="text-quiet mt-0.5">{o.address || "No gate address provided"}</p>
                      {o.notes && <p className="mt-1 text-quiet italic">Note: “{o.notes}”</p>}

                      <p className="mt-3 font-extrabold uppercase tracking-wider text-quiet text-[10px]">
                        Rider & Logistics
                      </p>
                      <p className="mt-1 text-body">
                        {o.riderName ? (
                          <span className="font-bold">
                            Assigned to: {o.riderName} ({o.riderPhone})
                          </span>
                        ) : (
                          <span className="text-amber-600 font-semibold dark:text-amber-400">
                            No rider dispatched yet
                          </span>
                        )}
                      </p>
                      {/* Rider assignment picker */}
                      <div className="mt-2 flex items-center gap-2">
                        <select
                          id={`rider-select-${o.id}`}
                          aria-label="Assign rider"
                          defaultValue={o.riderId ?? ""}
                          className="rounded-full border border-edge bg-surface px-3 py-1 text-xs font-bold outline-none"
                        >
                          <option value="">Select rider to assign…</option>
                          {data.riders.map((r) => (
                            <option key={r.id} value={r.id}>
                              {r.name} ({r.zoneName}) - {r.activeJobs} jobs
                            </option>
                          ))}
                        </select>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            const sel = document.getElementById(`rider-select-${o.id}`) as HTMLSelectElement;
                            if (sel && sel.value) {
                              act("orderAssignRider", { id: o.id, riderId: Number(sel.value) });
                            }
                          }}
                        >
                          Assign Rider
                        </Button>
                      </div>

                      <div className="mt-3 rounded-(--radius-sm) bg-surface p-2.5 border border-edge">
                        <p className="text-[10px] font-extrabold uppercase tracking-wider text-quiet">
                          Security Handshake (OTP)
                        </p>
                        <p className="mt-1 font-mono text-sm font-extrabold tracking-widest text-(--km-primary)">
                          {o.deliveryOtp}
                        </p>
                        <p className="text-[10px] text-quiet">Customer shares this code with rider at delivery.</p>
                      </div>
                    </div>

                    <div>
                      <p className="font-extrabold uppercase tracking-wider text-quiet text-[10px]">Itemized Basket</p>
                      <ul className="mt-1.5 space-y-1">
                        {o.items.map((item, idx) => (
                          <li key={idx} className="flex justify-between items-center text-xs">
                            <span>
                              <span className="font-bold">{item.qty}x</span> {item.name}
                              {item.options && <span className="text-quiet text-[11px]"> ({item.options})</span>}
                            </span>
                            <span className="price font-bold">{ksh(item.price * item.qty)}</span>
                          </li>
                        ))}
                      </ul>
                      <div className="mt-2 border-t border-edge pt-2 space-y-0.5 text-right text-xs">
                        <p className="text-quiet">Subtotal: {ksh(o.subtotal)}</p>
                        <p className="text-quiet">Boda Delivery Fee: {ksh(o.deliveryFee)}</p>
                        <p className="font-extrabold text-sm text-body">Total: {ksh(o.total)}</p>
                      </div>

                      {/* Timeline status log */}
                      <p className="mt-3 font-extrabold uppercase tracking-wider text-quiet text-[10px]">Status Audit Log</p>
                      <ul className="mt-1 space-y-1 max-h-24 overflow-y-auto pr-1">
                        {o.statusLog.map((log, idx) => (
                          <li key={idx} className="text-[11px] text-quiet flex justify-between">
                            <span className="font-medium text-body">
                              {log.status}: {log.note || "No note"}
                            </span>
                            <span className="shrink-0 ml-2">{timeAgo(log.at)}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  {/* Operational actions bar */}
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-edge pt-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-quiet mr-1">
                        Transition:
                      </span>
                      {o.status === "placed" && (
                        <Button size="sm" onClick={() => act("orderStatus", { id: o.id, status: "accepted" })}>
                          Accept Order
                        </Button>
                      )}
                      {o.status === "accepted" && (
                        <Button size="sm" onClick={() => act("orderStatus", { id: o.id, status: "preparing" })}>
                          Mark Preparing
                        </Button>
                      )}
                      {o.status === "preparing" && (
                        <Button size="sm" onClick={() => act("orderStatus", { id: o.id, status: "ready" })}>
                          Mark Ready for Boda
                        </Button>
                      )}
                      {o.status === "ready" && (
                        <Button size="sm" onClick={() => act("orderStatus", { id: o.id, status: "on_the_way" })}>
                          Dispatch (On The Way)
                        </Button>
                      )}
                      {o.status !== "delivered" && o.status !== "cancelled" && o.status !== "rejected" && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="!text-rose-600"
                          onClick={() => act("orderStatus", { id: o.id, status: "cancelled", note: "Cancelled by Admin" })}
                        >
                          Cancel Order
                        </Button>
                      )}
                    </div>

                    {/* Emergency OTP Override Trigger */}
                    {o.status !== "delivered" && o.status !== "cancelled" && o.status !== "rejected" && (
                      <Button
                        size="sm"
                        variant="ink"
                        className="bg-amber-600 hover:bg-amber-700 !text-white"
                        onClick={() => {
                          setOverrideModal(o);
                          setOverrideReason("");
                        }}
                      >
                        <AlertTriangle className="h-3.5 w-3.5" /> Emergency OTP Override
                      </Button>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}
        {list.length === 0 && <EmptyState className="my-6" title="No orders match" sub="Try adjusting your filters or search query." />}
      </div>

      {/* Pagination */}
      {pagination && pagination.totalPages > 1 && (
        <div className="mt-5 flex items-center justify-between gap-2 px-2">
          <button
            onClick={() => setPage(Math.max(1, page - 1))}
            disabled={page === 1}
            className="tap rounded-full border border-edge bg-surface px-3 py-1.5 text-xs font-bold disabled:opacity-50"
          >
            ← Prev
          </button>
          <span className="text-xs font-bold text-quiet">
            Page {page} of {pagination.totalPages} &nbsp;·&nbsp; {pagination.total} total orders
          </span>
          <button
            onClick={() => setPage(Math.min(pagination.totalPages, page + 1))}
            disabled={page === pagination.totalPages}
            className="tap rounded-full border border-edge bg-surface px-3 py-1.5 text-xs font-bold disabled:opacity-50"
          >
            Next →
          </button>
        </div>
      )}

      {/* Emergency OTP Override Modal */}
      {overrideModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-(--radius-lg) border border-edge bg-surface p-5 shadow-2xl">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400">
                <AlertTriangle className="h-5 w-5" />
                <h3 className="font-display text-base font-extrabold text-body">Emergency Delivery Override</h3>
              </div>
              <button onClick={() => setOverrideModal(null)} className="text-quiet hover:text-body">
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-2 text-xs text-quiet leading-relaxed">
              Use this when customer phone is offline, battery died, or SMS OTP failed to deliver at the gate. This marks{" "}
              <strong className="text-body">{overrideModal.orderNo}</strong> as Delivered and records your justification in the tamper-evident audit log.
            </p>

            <div className="mt-3 space-y-2">
              <label className="block text-[10px] font-extrabold uppercase tracking-wider text-quiet">
                Authorized Override Justification
              </label>
              <textarea
                value={overrideReason}
                onChange={(e) => setOverrideReason(e.target.value)}
                placeholder="e.g. Verified customer ID and physical handoff via rider call. Customer phone dead."
                rows={3}
                className="admin-in text-xs w-full"
              />
            </div>

            <div className="mt-4 flex gap-2">
              <Button
                variant="ink"
                full
                disabled={busy || overrideReason.trim().length < 3}
                className="bg-amber-600 hover:bg-amber-700 !text-white"
                onClick={async () => {
                  setBusy(true);
                  const ok = await act("orderOverrideOtp", { id: overrideModal.id, reason: overrideReason.trim() });
                  setBusy(false);
                  if (ok) setOverrideModal(null);
                }}
              >
                {busy ? "Authorizing…" : "Authorize & Mark Delivered"}
              </Button>
              <Button variant="outline" onClick={() => setOverrideModal(null)}>
                Cancel
              </Button>
            </div>
          </div>
        </div>
      )}
      {selected.size > 0 && (
        <div className="mt-4 p-3 rounded-(--radius-md) border border-amber-200 bg-amber-50/40 dark:border-amber-500/20 dark:bg-amber-500/5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-quite">
              {selected.size} order{selected.size > 1 ? "s" : ""} selected
            </span>
            <div className="flex items-center gap-2">
              <select
                value={bulkStatus}
                onChange={(e) => setBulkStatus(e.target.value as typeof bulkStatus)}
                className="rounded-full border border-edge bg-surface2 px-3 py-1.5 text-[10px] font-bold outline-none"
              >
                {["accepted", "preparing", "ready", "on_the_way", "delivered", "cancelled"].map((s) => (
                  <option key={s} value={s}>
                    {s.replace("_", " ").toUpperCase()}
                  </option>
                ))}
              </select>
              <Button onClick={handleBulkApply} disabled={busy} size="sm">
                {busy ? "Applying…" : "Apply to selected"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </Card>
  );
}

/* ================= AUDIT LOG TAB ================= */

function AuditLogTab({ data }: { data: AData }) {
  const logs = [...data.auditLogs].sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));

  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <PanelHead title="Admin Audit Log" sub="Tamper-evident record of admin actions across orders, stores, houses, and overrides." />
        </div>
      </div>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-xs border-collapse">
          <thead>
            <tr className="border-b border-edge">
              <th className="pb-2 text-left text-[10px] font-extrabold uppercase tracking-wider text-quiet">When</th>
              <th className="pb-2 text-left text-[10px] font-extrabold uppercase tracking-wider text-quiet">Admin</th>
              <th className="pb-2 text-left text-[10px] font-extrabold uppercase tracking-wider text-quiet">Action</th>
              <th className="pb-2 text-left text-[10px] font-extrabold uppercase tracking-wider text-quiet">Target</th>
              <th className="pb-2 text-left text-[10px] font-extrabold uppercase tracking-wider text-quiet">Target ID</th>
              <th className="pb-2 text-left text-[10px] font-extrabold uppercase tracking-wider text-quiet">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-edge">
            {logs.length === 0 ? (
              <tr>
                <td colSpan={6} className="h-24 flex items-center justify-center">
                  <EmptyState className="my-0" icon={<FileText className="h-6 w-6" />} title="No admin actions yet" sub="Actions you take will appear here." />
                </td>
              </tr>
            ) : (
              logs.map((entry) => (
                <tr key={`${entry.at}-${entry.action}-${entry.targetId}`} className="hover:bg-mist/30">
                  <td className="py-2.5 text-body font-medium">{new Date(entry.at).toLocaleString([], { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</td>
                  <td className="py-2.5 text-body font-medium">{entry.actor}</td>
                  <td className="py-2.5 text-quiet uppercase text-[10px] font-bold">{entry.action}</td>
                  <td className="py-2.5 text-body">{entry.target}</td>
                  <td className="py-2.5 text-quiet">{entry.targetId ?? "—"}</td>
                  <td className="py-2.5 text-quiet max-w-xs truncate">
                    {entry.meta && Object.entries(entry.meta).length > 0
                      ? Object.entries(entry.meta)
                          .map(([k, v]) => `${k}: ${String(v)}`)
                          .join(" · ")
                      : "—"}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {logs.length > 0 && (
        <p className="mt-4 text-[10px] text-faint">
          {logs.length} action{logs.length > 1 ? "s" : ""} logged. Entries are appended only and kept for the last 500 actions.
        </p>
      )}
    </Card>
  );
}

/* ================= TAB 3: PHASE 3 - VERTICAL HUBS & SLAS ================= */

function VerticalsTab({ data, act }: { data: AData; act: (a: string, p?: Record<string, unknown>) => Promise<boolean> }) {
  const [subTab, setSubTab] = useState<"kitchen" | "viewings" | "refill">("kitchen");

  const refillOrders = data.orders.filter((o) => o.flowType === "reorder");

  return (
    <div className="space-y-4">
      {/* Sub-nav switcher */}
      <div className="flex flex-wrap gap-2">
        <Chip
          active={subTab === "kitchen"}
          onClick={() => setSubTab("kitchen")}
          className="flex items-center gap-1.5"
        >
          <ChefHat className="h-3.5 w-3.5" /> Kitchen Rail & SLAs ({data.kitchenOrders.length} tickets)
          {data.stats.delayedKitchenOrders > 0 && (
            <span className="price ml-1 rounded-full bg-rose-500 px-1.5 text-[10px] font-extrabold text-white">
              {data.stats.delayedKitchenOrders} delayed
            </span>
          )}
        </Chip>

        <Chip
          active={subTab === "viewings"}
          onClick={() => setSubTab("viewings")}
          className="flex items-center gap-1.5"
        >
          <CalendarCheck className="h-3.5 w-3.5" /> Housing Viewings Desk ({data.viewingRequests.length})
          {data.stats.pendingViewings > 0 && (
            <span className="price ml-1 rounded-full bg-amber-500 px-1.5 text-[10px] font-extrabold text-white">
              {data.stats.pendingViewings} new
            </span>
          )}
        </Chip>

        <Chip
          active={subTab === "refill"}
          onClick={() => setSubTab("refill")}
          className="flex items-center gap-1.5"
        >
          <RotateCcw className="h-3.5 w-3.5" /> Refill & Asset Tracking ({refillOrders.length})
        </Chip>
      </div>

      {/* 1. Kitchen Rail & SLAs */}
      {subTab === "kitchen" && (
        <Card className="p-5">
          <PanelHead
            title="Kitchen Line & Food SLA Monitor"
            sub="Active restaurant & café tickets. The binding constraint in food is time. Flag overdue tickets and throttle busy kitchens."
          />

          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <Tile
              icon={<ChefHat className="h-4 w-4" />}
              label="Active Cooking"
              value={String(data.kitchenOrders.length)}
              sub="Tickets on the rail"
            />
            <Tile
              icon={<Timer className="h-4 w-4" />}
              label="Delayed Tickets"
              value={String(data.stats.delayedKitchenOrders)}
              sub={data.stats.delayedKitchenOrders > 0 ? "Exceeded prep target" : "All within SLA"}
              hot={data.stats.delayedKitchenOrders > 0}
            />
            <Tile
              icon={<Clock className="h-4 w-4" />}
              label="Average Prep SLA"
              value="20 mins"
              sub="Standard kitchen SLA"
            />
          </div>

          <div className="mt-5 space-y-3">
            {data.kitchenOrders.map((k) => (
              <div
                key={k.id}
                className={cn(
                  "rounded-(--radius-md) border p-4 transition",
                  k.isDelayed
                    ? "border-rose-200 bg-rose-50/50 dark:border-rose-500/20 dark:bg-rose-500/5"
                    : "border-edge bg-surface"
                )}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="price font-extrabold text-sm">{k.orderNo}</span>
                      <span className="font-bold text-body">{k.storeName}</span>
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-[10px] font-extrabold",
                          k.isDelayed
                            ? "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300"
                            : "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                        )}
                      >
                        {k.isDelayed ? `DELAYED BY ${k.delayedMinutes}m` : `COOKING (${k.elapsedMinutes}/${k.prepMinutes}m)`}
                      </span>
                    </div>

                    <p className="mt-1 text-xs text-quiet">
                      Customer: <span className="font-bold text-body">{k.customerName}</span> ({k.customerPhone}) · Placed {timeAgo(k.createdAt)}
                    </p>

                    <div className="mt-2 text-xs">
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-quiet">Dishes: </span>
                      {k.items.map((it, idx) => (
                        <span key={idx} className="font-medium mr-2">
                          {it.qty}x {it.name} {it.options && <span className="text-quiet">({it.options})</span>}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => act("storeToggleOpen", { id: k.storeId })}
                      className="!text-xs"
                    >
                      {k.storeIsOpen ? "Pause Kitchen (Busy)" : "Resume Kitchen (Open)"}
                    </Button>
                    <Button
                      size="sm"
                      onClick={() => act("orderStatus", { id: k.id, status: "ready" })}
                    >
                      Mark Ready for Dispatch
                    </Button>
                  </div>
                </div>
              </div>
            ))}
            {data.kitchenOrders.length === 0 && (
              <EmptyState
                className="my-6"
                icon={<ChefHat className="h-6 w-6" />}
                title="Kitchen rails are clear"
                sub="No cooking orders currently waiting on the pass."
              />
            )}
          </div>
        </Card>
      )}

      {/* 2. Housing Viewing Requests Desk */}
      {subTab === "viewings" && (
        <Card className="p-5">
          <PanelHead
            title="Housing Viewing Requests & Tenant Protection Desk"
            sub="Tenant viewing requests for verified houses. Protect tenants against viewing fee scams and monitor landlord responsiveness."
          />

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-edge text-[10px] font-extrabold uppercase tracking-wider text-quiet">
                  <th className="pb-2">Property Unit</th>
                  <th className="pb-2">Tenant</th>
                  <th className="pb-2">Preferred Date</th>
                  <th className="pb-2">Message</th>
                  <th className="pb-2">Status</th>
                  <th className="pb-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-edge">
                {data.viewingRequests.map((v) => (
                  <tr key={v.id} className="py-2.5">
                    <td className="py-3 font-bold text-body">
                      <div>{v.housingTitle}</div>
                      <div className="text-[11px] font-normal text-quiet">
                        {v.address} · Landlord: {v.landlordName} ({v.landlordPhone})
                      </div>
                    </td>
                    <td className="py-3 font-medium">
                      <div>{v.name}</div>
                      <div className="text-quiet text-[11px]">{v.phone}</div>
                    </td>
                    <td className="py-3 font-semibold text-body">{v.preferredDate || "Anytime"}</td>
                    <td className="py-3 text-quiet max-w-xs truncate">{v.message || "No message"}</td>
                    <td className="py-3">
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-[10px] font-extrabold",
                          v.status === "completed"
                            ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                            : v.status === "scheduled"
                            ? "bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300"
                            : v.status === "cancelled"
                            ? "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300"
                            : "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300"
                        )}
                      >
                        {v.status.toUpperCase()}
                      </span>
                    </td>
                    <td className="py-3 text-right">
                      <div className="flex justify-end gap-1.5">
                        {v.status === "new" && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="!py-1 !text-[11px]"
                            onClick={() => act("viewingStatus", { id: v.id, status: "scheduled" })}
                          >
                            Schedule
                          </Button>
                        )}
                        {v.status === "scheduled" && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="!py-1 !text-[11px] !text-emerald-600"
                            onClick={() => act("viewingStatus", { id: v.id, status: "completed" })}
                          >
                            Complete
                          </Button>
                        )}
                        {v.status !== "cancelled" && (
                          <Button
                            size="sm"
                            variant="ghost"
                            className="!py-1 !text-[11px] !text-rose-600"
                            onClick={() => act("viewingStatus", { id: v.id, status: "cancelled" })}
                          >
                            Cancel
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {data.viewingRequests.length === 0 && (
              <EmptyState
                className="my-6"
                icon={<CalendarCheck className="h-6 w-6" />}
                title="No viewing requests yet"
                sub="Tenants requesting property walk-throughs will appear here."
              />
            )}
          </div>
        </Card>
      )}

      {/* 3. Refill & Returnable Assets */}
      {subTab === "refill" && (
        <Card className="p-5">
          <PanelHead
            title="Refill Trades & Returnable Asset Control"
            sub="Water, LPG Gas cylinders and milk reorders. Track delivery windows and returnable bottle/cylinder asset exchanges."
          />

          <div className="mt-4 space-y-3">
            {refillOrders.map((ro) => (
              <div key={ro.id} className="rounded-(--radius-md) border border-edge bg-surface p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="price font-extrabold text-sm">{ro.orderNo}</span>
                      <span className="font-bold text-body">{ro.storeName}</span>
                      <span className="rounded-full bg-mist px-2 py-0.5 text-[10px] font-bold text-quiet uppercase">
                        {ro.status}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-quiet">
                      Customer: <span className="font-bold text-body">{ro.customerName}</span> ({ro.customerPhone}) · Address: {ro.address || "Gate delivery"}
                    </p>
                    <div className="mt-2 text-xs">
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-quiet">Refill Items: </span>
                      {ro.items.map((it, idx) => (
                        <span key={idx} className="font-medium mr-2">
                          {it.qty}x {it.name}
                        </span>
                      ))}
                    </div>
                    <div className="mt-2 flex items-center gap-2 text-[11px] text-emerald-700 bg-emerald-50 dark:bg-emerald-500/10 dark:text-emerald-300 p-2 rounded-(--radius-xs)">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                      <span>Empty cylinder/jerrycan exchange verified at delivery gate.</span>
                    </div>
                  </div>

                  <div className="text-right">
                    <p className="price font-extrabold text-sm">{ksh(ro.total)}</p>
                    <p className="text-[10px] text-quiet mt-0.5 uppercase">{ro.paymentMethod}</p>
                  </div>
                </div>
              </div>
            ))}
            {refillOrders.length === 0 && (
              <EmptyState className="my-6" title="No active refill orders" sub="LPG gas and clean water refills will appear here." />
            )}
          </div>
        </Card>
      )}
    </div>
  );
}

/* ================= TAB 4: BODA FLEET & COD DEBT ================= */

function RidersTab({ data, act }: { data: AData; act: (a: string, p?: Record<string, unknown>) => Promise<boolean> }) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [zoneId, setZoneId] = useState(data.zones[0]?.id ? String(data.zones[0].id) : "1");
  const [createAccount, setCreateAccount] = useState(false);
  const [username, setUsername] = useState("");
  const [busy, setBusy] = useState(false);
  const [settleRider, setSettleRider] = useState<ARider | null>(null);
  const [createLogin, setCreateLogin] = useState<ARider | null>(null);
  const [loginUsername, setLoginUsername] = useState("");
  const [zoneFilter, setZoneFilter] = useState("all");

  const totalCodCustody = data.riders.reduce((acc, r) => acc + r.codDue, 0);
  const ridersList = zoneFilter === "all" ? data.riders : data.riders.filter((r) => String(r.zoneId) === zoneFilter);

  return (
    <div className="space-y-4">
      {/* Fleet summary strip */}
      <div className="grid gap-3 sm:grid-cols-4">
        <Tile icon={<Bike className="h-4 w-4" />} label="Fleet Size" value={String(data.riders.length)} sub="Registered riders" />
        <Tile
          icon={<CheckCircle2 className="h-4 w-4" />}
          label="On-Duty Riders"
          value={String(data.riders.filter((r) => r.isActive).length)}
          sub="Available for dispatch"
        />
        <Tile
          icon={<Clock className="h-4 w-4" />}
          label="Active Deliveries"
          value={String(data.riders.reduce((s, r) => s + r.activeJobs, 0))}
          sub="Packages on the road"
        />
        <Tile
          icon={<DollarSign className="h-4 w-4" />}
          label="COD Cash in Custody"
          value={ksh(totalCodCustody)}
          sub="Unremitted rider cash"
          hot={totalCodCustody > 0}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        {/* Riders Table */}
        <Card className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <PanelHead
              title="Boda-Boda Delivery Fleet"
              sub="Riders deliver packages with OTP verification and collect COD payments on behalf of merchants."
            />
            <select
              value={zoneFilter}
              onChange={(e) => setZoneFilter(e.target.value)}
              className="rounded-full border border-edge bg-surface2 px-3 py-1.5 text-xs font-bold outline-none"
            >
              <option value="all">All Zones</option>
              {data.zones.map((z) => (
                <option key={z.id} value={z.id}>
                  {z.name}
                </option>
              ))}
            </select>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-edge text-[10px] font-extrabold uppercase tracking-wider text-quiet">
                  <th className="pb-2">Rider</th>
                  <th className="pb-2">Zone</th>
                  <th className="pb-2">Status</th>
                  <th className="pb-2">Login</th>
                  <th className="pb-2">Active Jobs</th>
                  <th className="pb-2">COD Cash Held</th>
                  <th className="pb-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-edge">
                {ridersList.map((r) => (
                  <tr key={r.id} className="py-2.5">
                    <td className="py-3 font-bold text-body">
                      <div>{r.name}</div>
                      <div className="text-[11px] font-normal text-quiet">{r.phone}</div>
                    </td>
                    <td className="py-3 text-quiet">{r.zoneName}</td>
                    <td className="py-3">
                      <button
                        onClick={() => act("riderToggle", { id: r.id })}
                        className={cn(
                          "tap rounded-full px-2.5 py-0.5 text-[10px] font-extrabold transition",
                          r.isActive
                            ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                            : "bg-mist text-quiet"
                        )}
                      >
                        {r.isActive ? "On Duty" : "Off Duty"}
                      </button>
                    </td>
                    <td className="py-3">
                      {r.userId ? (
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-extrabold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                          Linked
                        </span>
                      ) : (
                        <button
                          onClick={() => {
                            setCreateLogin(r);
                            setLoginUsername(r.name.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, ""));
                          }}
                          className="tap rounded-full bg-mist px-2 py-0.5 text-[10px] font-extrabold text-quiet hover:text-body"
                        >
                          Create login
                        </button>
                      )}
                    </td>
                    <td className="py-3">
                      <span className="font-extrabold price">{r.activeJobs}</span>
                      <span className="text-quiet text-[11px]"> ({r.completedJobs} done)</span>
                    </td>
                    <td className="py-3">
                      <span className={cn("price font-extrabold", r.codDue > 0 ? "text-amber-600 dark:text-amber-400" : "text-quiet")}>
                        {ksh(r.codDue)}
                      </span>
                      {r.codSettled > 0 && (
                        <div className="text-[10px] text-quiet">Settled: {ksh(r.codSettled)}</div>
                      )}
                    </td>
                    <td className="py-3 text-right">
                      {r.codDue > 0 ? (
                        <Button
                          size="sm"
                          variant="outline"
                          className="!py-1 !text-[11px]"
                          onClick={() => setSettleRider(r)}
                        >
                          Settle Cash
                        </Button>
                      ) : (
                        <span className="text-[11px] text-quiet">Cleared</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {ridersList.length === 0 && <EmptyState className="my-6" title="No riders in this zone" sub="Adjust the filter or onboard a new boda rider below." />}
          </div>
        </Card>

        {/* Add Rider Form */}
        <Card className="p-5">
          <PanelHead title="Register Rider" sub="Onboard verified local riders with motorbikes." />
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!name.trim() || !phone.trim()) return;
              if (createAccount && username.trim().length < 3) return;
              setBusy(true);
              const ok = await act("riderAdd", {
                name: name.trim(),
                phone: phone.trim(),
                zoneId: Number(zoneId),
                createAccount,
                username: username.trim().toLowerCase(),
              });
              setBusy(false);
              if (ok) {
                setName("");
                setPhone("");
                setUsername("");
                setCreateAccount(false);
              }
            }}
            className="mt-4 space-y-3 text-xs"
          >
            <div>
              <label className="block text-[10px] font-extrabold uppercase tracking-wider text-quiet">Rider Name</label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. John Mwangi"
                className="admin-in mt-1 w-full"
                required
              />
            </div>
            <div>
              <label className="block text-[10px] font-extrabold uppercase tracking-wider text-quiet">Phone (M-Pesa)</label>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="254711900100"
                className="admin-in mt-1 w-full"
                required
              />
            </div>
            <div>
              <label className="block text-[10px] font-extrabold uppercase tracking-wider text-quiet">Home Zone</label>
              <select
                value={zoneId}
                onChange={(e) => setZoneId(e.target.value)}
                className="admin-in mt-1 w-full font-bold"
              >
                {data.zones.map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.name}
                  </option>
                ))}
              </select>
            </div>
            <label className="flex items-center gap-2 text-xs font-bold text-body">
              <input type="checkbox" checked={createAccount} onChange={(e) => setCreateAccount(e.target.checked)} style={{ accentColor: "var(--km-primary)" }} />
              Create login account for this rider
            </label>
            {createAccount && (
              <div>
                <label className="block text-[10px] font-extrabold uppercase tracking-wider text-quiet">Username</label>
                <input
                  value={username}
                  onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))}
                  placeholder="e.g. john_mwangi"
                  className="admin-in mt-1 w-full"
                />
                <p className="mt-1 text-[10px] text-quiet">This creates a rider login they can use on /login.</p>
              </div>
            )}
            <Button type="submit" full disabled={busy} className="mt-2">
              {busy ? "Registering…" : createAccount ? "Add Rider + Create Login" : "Add Boda Rider"}
            </Button>
          </form>
        </Card>
      </div>

      {/* Create Rider Login Modal */}
      {createLogin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-(--radius-lg) border border-edge bg-surface p-5 shadow-2xl">
            <h3 className="font-display text-base font-extrabold">Create Rider Login</h3>
            <p className="mt-1 text-xs text-quiet">
              Create a login account for <strong className="text-body">{createLogin.name}</strong> so they can access /rider.
            </p>
            <div className="mt-3">
              <label className="block text-[10px] font-extrabold uppercase tracking-wider text-quiet">Username</label>
              <input
                value={loginUsername}
                onChange={(e) => setLoginUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))}
                className="admin-in mt-1 w-full"
              />
              <p className="mt-1 text-[10px] text-quiet">Phone: {createLogin.phone}</p>
            </div>
            <div className="mt-4 flex gap-2">
              <Button
                full
                disabled={loginUsername.length < 3}
                onClick={async () => {
                  const ok = await act("riderCreateAccount", { id: createLogin.id, username: loginUsername.trim().toLowerCase() });
                  if (ok) setCreateLogin(null);
                }}
              >
                Create Account
              </Button>
              <Button variant="outline" onClick={() => setCreateLogin(null)}>
                Cancel
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Settle COD Remittance Modal */}
      {settleRider && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-(--radius-lg) border border-edge bg-surface p-5 shadow-2xl">
            <h3 className="font-display text-base font-extrabold">Settle Rider Cash Handover</h3>
            <p className="mt-1 text-xs text-quiet">
              Record that rider <strong className="text-body">{settleRider.name}</strong> turned in their cash on delivery receipts to the store/hub.
            </p>
            <div className="mt-3 rounded-(--radius-sm) bg-surface2 p-3 border border-edge">
              <div className="flex justify-between text-xs">
                <span>Lifetime COD Handled:</span>
                <span className="price font-bold">{ksh(settleRider.codCollected)}</span>
              </div>
              <div className="flex justify-between text-xs mt-1">
                <span>Currently Owed:</span>
                <span className="price font-extrabold text-amber-600 dark:text-amber-400">{ksh(settleRider.codDue)}</span>
              </div>
            </div>

            <div className="mt-4 flex gap-2">
              <Button
                full
                onClick={async () => {
                  const ok = await act("riderSettleCod", { id: settleRider.id, amount: settleRider.codCollected });
                  if (ok) setSettleRider(null);
                }}
              >
                Confirm Full Cash Clearance
              </Button>
              <Button variant="outline" onClick={() => setSettleRider(null)}>
                Cancel
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ================= TAB 5: RECONCILIATION & PAYOUTS LEDGER ================= */

function FinanceTab({ data, act }: { data: AData; act: (a: string, p?: Record<string, unknown>) => Promise<boolean> }) {
  const f = data.finance;
  const totalPendingPayout = f.storeLedger
    .filter((s) => s.payoutStatus !== "settled" && s.netPayout > 0)
    .reduce((sum, s) => sum + s.netPayout, 0);

  return (
    <div className="space-y-4">
      {/* Financial KPIs */}
      <div className="grid gap-3 sm:grid-cols-4">
        <Tile icon={<Receipt className="h-4 w-4" />} label="Delivered GMV" value={ksh(f.gmv)} sub="Excludes cancelled orders" accent />
        <Tile
          icon={<DollarSign className="h-4 w-4" />}
          label={`Platform Cut (${f.commissionRate}%)`}
          value={ksh(f.platformCommission)}
          sub="Earned platform fees"
        />
        <Tile icon={<Bike className="h-4 w-4" />} label="Rider Delivery Fees" value={ksh(f.deliveryFees)} sub="Disbursed to logistics" />
        <Tile icon={<CreditCard className="h-4 w-4" />} label="Net Merchant Payable" value={ksh(f.vendorNet)} sub="Total owed to vendors" />
      </div>

      {/* Payment Rails Split */}
      <Card className="p-5">
        <PanelHead title="Payment Rail Breakdown" sub="M-Pesa STK push vs Cash on Delivery collection across neighbourhoods." />
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div className="rounded-(--radius-md) border border-emerald-200 bg-emerald-50/50 p-4 dark:border-emerald-500/20 dark:bg-emerald-500/5">
            <p className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
              M-Pesa Digital Receipts
            </p>
            <p className="price mt-1 font-display text-xl font-extrabold">{ksh(f.mpesaTotal)}</p>
            <p className="mt-1 text-xs text-quiet">Direct to Kijiji Till #{data.settings.mpesaTill}</p>
          </div>

          <div className="rounded-(--radius-md) border border-amber-200 bg-amber-50/50 p-4 dark:border-amber-500/20 dark:bg-amber-500/5">
            <p className="text-[10px] font-extrabold uppercase tracking-wider text-amber-700 dark:text-amber-300">
              Cash on Delivery (COD) Handled
            </p>
            <p className="price mt-1 font-display text-xl font-extrabold">{ksh(f.codTotal)}</p>
            <p className="mt-1 text-xs text-quiet">Collected in person by riders at customer gates</p>
          </div>
        </div>
      </Card>

      {/* Merchant Payout Ledger */}
      <Card className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <PanelHead
            title="Merchant Payouts Ledger"
            sub="Three-way automated commission split. Pay vendors their net sales (Gross Sales - Platform Commission)."
          />
          <span className="price text-xs font-extrabold text-quiet">
            Pending Payouts: <span className="text-body font-bold">{ksh(totalPendingPayout)}</span>
          </span>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-edge text-[10px] font-extrabold uppercase tracking-wider text-quiet">
                <th className="pb-2">Merchant Store</th>
                <th className="pb-2">Flow</th>
                <th className="pb-2">Completed Orders</th>
                <th className="pb-2">Gross Sales</th>
                <th className="pb-2">Platform Cut ({f.commissionRate}%)</th>
                <th className="pb-2">Net Due to Vendor</th>
                <th className="pb-2">Status</th>
                <th className="pb-2 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-edge">
              {f.storeLedger.map((s) => (
                <tr key={s.storeId} className="py-2.5">
                  <td className="py-3 font-bold text-body">{s.storeName}</td>
                  <td className="py-3">
                    <span className="rounded-full bg-mist px-2 py-0.5 text-[10px] font-bold text-quiet uppercase">
                      {s.flowType}
                    </span>
                  </td>
                  <td className="py-3 price font-extrabold">{s.orderCount}</td>
                  <td className="py-3 price">{ksh(s.grossSales)}</td>
                  <td className="py-3 price text-quiet">{ksh(s.commission)}</td>
                  <td className="py-3 price font-extrabold text-body">{ksh(s.netPayout)}</td>
                  <td className="py-3">
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 text-[10px] font-extrabold",
                        s.payoutStatus === "settled"
                          ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                          : "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300"
                      )}
                    >
                      {s.payoutStatus === "settled" ? "Settled" : "Pending"}
                    </span>
                  </td>
                  <td className="py-3 text-right">
                    {s.grossSales > 0 ? (
                      <Button
                        size="sm"
                        variant="outline"
                        className="!py-1 !text-[11px]"
                        onClick={() =>
                          act("storePayoutMark", {
                            storeId: s.storeId,
                            status: s.payoutStatus === "settled" ? "pending" : "paid",
                          })
                        }
                      >
                        {s.payoutStatus === "settled" ? "Mark Pending" : "Mark Paid"}
                      </Button>
                    ) : (
                      <span className="text-[11px] text-quiet">No sales yet</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

/* ================= STORE MONETIZATION TAB ================= */

const PLAN_LABELS: Record<string, { label: string; hint: string }> = {
  markup: { label: "Markup (spread)", hint: "Customer pays base + fee. Good for groceries / minimarts." },
  commission: { label: "Commission %", hint: "Customer pays vendor's price, you take % from payout. Good for electronics." },
  subscription: { label: "Subscription + commission", hint: "Flat monthly fee + small commission. Good for clothing boutiques." },
  lead_fee: { label: "Lead / booking fee", hint: "Fee per confirmed booking. Good for services (fundi, salon)." },
  free: { label: "Free", hint: "No fee — e.g. pharmacy or listing-only sellers." },
};

function MonetizationTab({ data, act }: { data: AData; act: (a: string, p?: Record<string, unknown>) => Promise<boolean> }) {
  const [activeId, setActiveId] = useState<number | null>(null);
  const active = data.stores.find((s) => s.id === activeId) ?? data.stores[0] ?? null;

  const [form, setForm] = useState({
    plan: "markup",
    markupPercent: 5,
    markupFloorKes: 5,
    markupCapKes: 50,
    commissionPercent: 3,
    subscriptionKes: 1500,
    subscriptionItemLimit: 200,
    bookingFeeKes: 80,
    planActiveFrom: "",
    planActiveUntil: "",
    planNotes: "",
  });

  // sync the editor when the selected store (or its plan) changes
  const activeKey = active ? `${active.id}:${active.monetization?.plan ?? "markup"}` : "";
  const [lastKey, setLastKey] = useState("");
  if (active && activeKey !== lastKey) {
    setLastKey(activeKey);
    const m = active.monetization;
    setForm({
      plan: m?.plan ?? "markup",
      markupPercent: m?.markupPercent ?? 5,
      markupFloorKes: m?.markupFloorKes ?? 5,
      markupCapKes: m?.markupCapKes ?? 50,
      commissionPercent: m?.commissionPercent ?? 3,
      subscriptionKes: m?.subscriptionKes ?? 1500,
      subscriptionItemLimit: m?.subscriptionItemLimit ?? 200,
      bookingFeeKes: m?.bookingFeeKes ?? 80,
      planActiveFrom: m?.planActiveFrom ? m.planActiveFrom.slice(0, 10) : "",
      planActiveUntil: m?.planActiveUntil ? m.planActiveUntil.slice(0, 10) : "",
      planNotes: m?.planNotes ?? "",
    });
  }

  const save = async () => {
    if (!active) return;
    await act("storeMonetization", { storeId: active.id, ...form });
  };

  if (!active) {
    return (
      <EmptyState icon={<Receipt className="h-6 w-6" />} title="No stores yet" sub="Approved stores will appear here with their negotiated plan." />
    );
  }

  const sel = form;

  return (
    <div className="space-y-4">
      <PanelHead
        title="Per-store monetization plan"
        sub="Negotiate the deal, then flip the toggle here. Switching the plan only affects new orders — existing orders keep the fee frozen at checkout."
      />

      <div className="flex flex-wrap gap-2">
        {data.stores.map((s) => (
          <button
            key={s.id}
            onClick={() => setActiveId(s.id)}
            className={cn(
              "tap flex items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-extrabold transition",
              s.id === active.id
                ? "border-transparent bg-ink text-white shadow-sm"
                : "border-edge bg-surface text-body/70 hover:border-(--km-primary)/40 hover:text-body"
            )}
          >
            {s.name}
            <span className={cn("text-[10px]", s.id === active.id ? "text-white/70" : "text-faint")}>
              {PLAN_LABELS[s.monetization?.plan ?? "markup"]?.label ?? "Markup"}
            </span>
          </button>
        ))}
      </div>

      <Card className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="font-display text-lg font-extrabold">{active.name}</h3>
            <p className="mt-0.5 text-xs text-quiet">
              {active.typeName} · {active.flowType} · Owner: {active.ownerName || "—"} {active.ownerPhone ? `· ${active.ownerPhone}` : ""}
            </p>
          </div>
          <span className="rounded-full bg-mist px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-quiet">
            {active.flowType}
          </span>
        </div>

        <div className="mt-5">
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-quiet">Plan</p>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {Object.entries(PLAN_LABELS).map(([key, meta]) => (
              <button
                key={key}
                type="button"
                onClick={() => setForm((f) => ({ ...f, plan: key }))}
                className={cn(
                  "tap rounded-(--radius-md) border p-3 text-left transition",
                  sel.plan === key ? "border-(--km-primary) bg-(--km-primary)/5" : "border-edge hover:border-line2"
                )}
              >
                <span className="flex items-center justify-between gap-2">
                  <span className="text-sm font-extrabold">{meta.label}</span>
                  {sel.plan === key && <Check className="h-4 w-4 text-(--km-primary)" />}
                </span>
                <span className="mt-1 block text-[11px] leading-relaxed text-quiet">{meta.hint}</span>
              </button>
            ))}
          </div>
        </div>

        {(sel.plan === "markup" || sel.plan === "commission" || sel.plan === "subscription") && (
          <div className="mt-5 grid gap-4 sm:grid-cols-3">
            {sel.plan === "markup" && (
              <>
                <NumField label="Markup %" value={sel.markupPercent} min={0} max={30} onChange={(v) => setForm((f) => ({ ...f, markupPercent: v }))} />
                <NumField label="Floor (KSh)" value={sel.markupFloorKes} min={0} max={200} onChange={(v) => setForm((f) => ({ ...f, markupFloorKes: v }))} />
                <NumField label="Cap (KSh)" value={sel.markupCapKes} min={0} max={500} onChange={(v) => setForm((f) => ({ ...f, markupCapKes: v }))} />
              </>
            )}
            {(sel.plan === "commission" || sel.plan === "subscription") && (
              <NumField label="Commission %" value={sel.commissionPercent} min={0} max={30} onChange={(v) => setForm((f) => ({ ...f, commissionPercent: v }))} />
            )}
            {sel.plan === "subscription" && (
              <>
                <NumField label="Flat fee / month (KSh)" value={sel.subscriptionKes} min={0} max={50000} onChange={(v) => setForm((f) => ({ ...f, subscriptionKes: v }))} />
                <NumField label="Item limit" value={sel.subscriptionItemLimit} min={10} max={5000} onChange={(v) => setForm((f) => ({ ...f, subscriptionItemLimit: v }))} />
              </>
            )}
          </div>
        )}

        {sel.plan === "lead_fee" && (
          <div className="mt-5 grid gap-4 sm:grid-cols-3">
            <NumField label="Booking fee (KSh)" value={sel.bookingFeeKes} min={0} max={5000} onChange={(v) => setForm((f) => ({ ...f, bookingFeeKes: v }))} />
          </div>
        )}

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <Field label="Plan active from">
            <input type="date" value={sel.planActiveFrom} onChange={(e) => setForm((f) => ({ ...f, planActiveFrom: e.target.value }))} className={inputCls} />
          </Field>
          <Field label="Plan active until">
            <input type="date" value={sel.planActiveUntil} onChange={(e) => setForm((f) => ({ ...f, planActiveUntil: e.target.value }))} className={inputCls} />
          </Field>
          <Field label="Notes (agreed on call, etc.)" className="sm:col-span-2">
            <input
              value={sel.planNotes}
              onChange={(e) => setForm((f) => ({ ...f, planNotes: e.target.value }))}
              placeholder="e.g. Agreed 5% for December; review in January"
              className={inputCls}
            />
          </Field>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-edge pt-4">
          <p className="text-[11px] text-faint">
            Fee example: {planExample(sel.plan, sel)}
          </p>
          <Button size="lg" onClick={save}>
            <Check className="h-4 w-4" /> Save plan
          </Button>
        </div>
      </Card>

      <Card className="p-5">
        <PanelHead title="All stores at a glance" sub="Current negotiated plan per store." />
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-edge text-[10px] font-extrabold uppercase tracking-wider text-quiet">
                <th className="pb-2">Store</th>
                <th className="pb-2">Flow</th>
                <th className="pb-2">Plan</th>
                <th className="pb-2">Parameters</th>
                <th className="pb-2">Until</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-edge">
              {data.stores.map((s) => {
                const m = s.monetization;
                return (
                  <tr key={s.id}>
                    <td className="py-3 font-bold text-body">{s.name}</td>
                    <td className="py-3"><span className="rounded-full bg-mist px-2 py-0.5 text-[10px] font-bold text-quiet uppercase">{s.flowType}</span></td>
                    <td className="py-3">{PLAN_LABELS[m?.plan ?? "markup"]?.label ?? "Markup"}</td>
                    <td className="py-3 text-quiet">
                      {m?.plan === "markup" && `${m.markupPercent}% (floor ${m.markupFloorKes}, cap ${m.markupCapKes})`}
                      {(m?.plan === "commission" || m?.plan === "subscription") && `${m.commissionPercent}%`}
                      {m?.plan === "subscription" && ` + KSh ${m.subscriptionKes}/mo · ${m.subscriptionItemLimit} items`}
                      {m?.plan === "lead_fee" && `KSh ${m.bookingFeeKes} / booking`}
                      {m?.plan === "free" && "—"}
                    </td>
                    <td className="py-3 text-quiet">{m?.planActiveUntil ? new Date(m.planActiveUntil).toLocaleDateString() : "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

function planExample(
  plan: string,
  f: {
    markupPercent: number;
    markupFloorKes: number;
    markupCapKes: number;
    commissionPercent: number;
    subscriptionKes: number;
    bookingFeeKes: number;
  }
) {
  if (plan === "markup") {
    const raw = Math.round(170 * (f.markupPercent / 100));
    const fee = Math.min(f.markupCapKes, Math.max(f.markupFloorKes, raw));
    return `Unga at base 170 → fee KSh ${fee}, customer pays ${170 + fee}`;
  }
  if (plan === "commission" || plan === "subscription") {
    return `TV at KSh 30,000 → you take KSh ${Math.round(30000 * (f.commissionPercent / 100))} (${f.commissionPercent}%)`;
  }
  if (plan === "subscription") return `Flat KSh ${f.subscriptionKes}/month`;
  if (plan === "lead_fee") return `KSh ${f.bookingFeeKes} per confirmed booking`;
  return "No fee on orders";
}

function NumField({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
}) {
  return (
    <Field label={label}>
      <input
        type="number"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Math.max(min, Math.min(max, Number(e.target.value) || min)))}
        className={inputCls}
      />
    </Field>
  );
}

/* ================= TAB 6: VERIFICATION QUEUE ================= */

function VerifyTab({ data, act }: { data: AData; act: (a: string, p?: Record<string, unknown>) => Promise<boolean> }) {
  const [storeFilter, setStoreFilter] = useState<"pending" | "approved" | "rejected" | "all">("pending");
  const [houseFilter, setHouseFilter] = useState<"pending" | "verified" | "rejected" | "all">("pending");
  const [activeSegment, setActiveSegment] = useState<"stores" | "houses">("stores");

  const filteredStores = data.stores.filter((s) => {
    if (storeFilter === "all") return true;
    if (storeFilter === "pending") return !s.isVerified || s.status === "pending";
    return s.status === storeFilter;
  });

  const filteredHouses = data.housing.filter((h) => {
    if (houseFilter === "all") return true;
    return h.status === houseFilter;
  });

  return (
    <div className="space-y-4">
      {/* Segment Switcher */}
      <div className="flex gap-2">
        <Chip
          active={activeSegment === "stores"}
          onClick={() => setActiveSegment("stores")}
          className="flex items-center gap-1.5"
        >
          <StoreIcon className="h-3.5 w-3.5" /> Stores & Vendors ({data.stats.pendingStores} pending)
        </Chip>
        <Chip
          active={activeSegment === "houses"}
          onClick={() => setActiveSegment("houses")}
          className="flex items-center gap-1.5"
        >
          <Building className="h-3.5 w-3.5" /> Landlords & Housing ({data.stats.pendingHouses} pending)
        </Chip>
      </div>

      {activeSegment === "stores" ? (
        <Card className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <PanelHead
              title="Store Verification & Merchant Onboarding"
              sub="Self-serve signups land here as pending. Approved stores go live with badges on the homepage."
            />
            <div className="flex gap-1.5">
              {(["pending", "approved", "rejected", "all"] as const).map((sf) => (
                <button
                  key={sf}
                  onClick={() => setStoreFilter(sf)}
                  className={cn(
                    "rounded-full px-3 py-1 text-xs font-bold transition",
                    storeFilter === sf ? "bg-ink text-white" : "bg-surface2 text-quiet hover:text-body"
                  )}
                >
                  {sf.toUpperCase()}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4 space-y-3">
            {filteredStores.map((s) => (
              <div key={s.id} className="rounded-(--radius-md) border border-edge bg-surface p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-display text-sm font-extrabold">{s.name}</p>
                      <span className="rounded-full bg-mist px-2 py-0.5 text-[10px] font-bold text-quiet uppercase">
                        {s.flowType} flow
                      </span>
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-[10px] font-extrabold",
                          s.status === "approved"
                            ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                            : s.status === "rejected"
                            ? "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300"
                            : "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300"
                        )}
                      >
                        {s.status.toUpperCase()}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-quiet">
                      {s.typeName} · {s.zoneName} · Phone: {s.phone} · Applied {timeAgo(s.createdAt)}
                    </p>
                    {s.tagline && <p className="mt-0.5 text-xs text-body italic">“{s.tagline}”</p>}
                    {s.ownerName && (
                      <p className="mt-1 text-[11px] text-quiet">
                        Account Owner: <span className="font-semibold text-body">{s.ownerName}</span> ({s.ownerPhone})
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {s.status !== "approved" && (
                      <>
                        <Button
                          size="sm"
                          onClick={() => act("verifyStore", { id: s.id, badge: "verified" })}
                        >
                          Approve · Verified
                        </Button>
                        <Button
                          size="sm"
                          variant="ink"
                          onClick={() => act("verifyStore", { id: s.id, badge: "licensed" })}
                        >
                          Approve · Licensed
                        </Button>
                      </>
                    )}
                    {s.status !== "rejected" && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="!text-rose-600 hover:!border-rose-300"
                        onClick={() => act("rejectStore", { id: s.id })}
                      >
                        Reject
                      </Button>
                    )}
                    {s.status !== "pending" && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => act("resetStore", { id: s.id })}
                      >
                        Reset to Pending
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            ))}
            {filteredStores.length === 0 && <EmptyState className="my-6" title="No stores in this queue" sub="All clear!" />}
          </div>
        </Card>
      ) : (
        <Card className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <PanelHead
              title="Landlord & Property Verification"
              sub="Protect tenants from fake viewings and rental scams. Approved properties go live with verified badges."
            />
            <div className="flex gap-1.5">
              {(["pending", "verified", "rejected", "all"] as const).map((hf) => (
                <button
                  key={hf}
                  onClick={() => setHouseFilter(hf)}
                  className={cn(
                    "rounded-full px-3 py-1 text-xs font-bold transition",
                    houseFilter === hf ? "bg-ink text-white" : "bg-surface2 text-quiet hover:text-body"
                  )}
                >
                  {hf.toUpperCase()}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4 space-y-3">
            {filteredHouses.map((h) => (
              <div key={h.id} className="rounded-(--radius-md) border border-edge bg-surface p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="font-display text-sm font-extrabold">{h.title}</p>
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-[10px] font-extrabold",
                          h.status === "verified"
                            ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                            : h.status === "rejected"
                            ? "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300"
                            : "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300"
                        )}
                      >
                        {h.status.toUpperCase()}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-quiet">
                      {h.address} · {h.zoneName} · {h.bedrooms} bed, {h.bathrooms} bath · Rent:{" "}
                      <span className="font-bold price text-body">{ksh(h.rent)}/mo</span> · Deposit: {ksh(h.deposit)}
                    </p>
                    <p className="mt-0.5 text-xs text-quiet">
                      Landlord: <span className="font-semibold text-body">{h.landlordName}</span> ({h.landlordPhone}) · Listed {timeAgo(h.createdAt)}
                    </p>
                    {h.amenities && h.amenities.length > 0 && (
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {h.amenities.map((am, i) => (
                          <span key={i} className="rounded-full bg-mist px-2 py-0.5 text-[10px] font-medium text-quiet">
                            {am}
                          </span>
                        ))}
                      </div>
                    )}
                    <div className="mt-2.5 flex flex-wrap items-center gap-2">
                      {h.photos.length > 0 ? (
                        h.photos.slice(0, 6).map((p) => (
                          <a
                            key={p.id}
                            href={`/housing/${h.id}`}
                            target="_blank"
                            rel="noreferrer"
                            title={p.caption || "Open photo tour"}
                            className="tap relative h-14 w-20 overflow-hidden rounded-(--radius-sm) ring-1 ring-edge transition hover:ring-2"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={p.image}
                              alt={p.caption || h.title}
                              className="h-full w-full object-cover"
                            />
                          </a>
                        ))
                      ) : (
                        <span className="text-[11px] font-semibold text-quiet">No photos on this listing.</span>
                      )}
                      <a
                        href={`/housing/${h.id}`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[11px] font-extrabold underline decoration-2 underline-offset-2"
                        style={{ color: "var(--km-primary)" }}
                      >
                        Open full tour ({h.photos.length})
                      </a>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button size="sm" variant="outline" href={`/housing/${h.id}/manage`}>
                      Manage photos
                    </Button>
                    {h.status !== "verified" && (
                      <Button size="sm" onClick={() => act("verifyHouse", { id: h.id })}>
                        Approve & Badge
                      </Button>
                    )}
                    {h.status !== "rejected" && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="!text-rose-600"
                        onClick={() => act("rejectHouse", { id: h.id })}
                      >
                        Reject
                      </Button>
                    )}
                    {h.status !== "pending" && (
                      <Button size="sm" variant="outline" onClick={() => act("resetHouse", { id: h.id })}>
                        Reset to Pending
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            ))}
            {filteredHouses.length === 0 && <EmptyState className="my-6" title="No property submissions in this view" sub="All clear!" />}
          </div>
        </Card>
      )}
    </div>
  );
}

/* ================= TAB 7: PHARMACY & PRESCRIPTIONS DESK ================= */

function PharmacyTab({
  data,
  act,
}: {
  data: AData;
  act: (a: string, p?: Record<string, unknown>) => Promise<boolean>;
}) {
  const [filter, setFilter] = useState("all");
  const [previewScript, setPreviewScript] = useState<string | null>(null);

  const list = filter === "all" ? data.consultations : data.consultations.filter((c) => c.status === filter);

  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PanelHead
          title="Pharmacy Consultation & Prescription Compliance"
          sub="Kenya Pharmacy and Poisons Board (PPB) compliance desk. Audit medical symptom intakes and doctor script uploads."
        />
        <div className="flex gap-1.5">
          {["all", "pending", "approved", "dispensed", "rejected"].map((st) => (
            <button
              key={st}
              onClick={() => setFilter(st)}
              className={cn(
                "rounded-full px-3 py-1 text-xs font-bold transition",
                filter === st ? "bg-ink text-white" : "bg-surface2 text-quiet hover:text-body"
              )}
            >
              {st.toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4 space-y-3">
        {list.map((c) => (
          <div key={c.id} className="rounded-(--radius-md) border border-edge bg-surface p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-extrabold text-(--km-primary)">{c.ref}</span>
                  <span className="rounded-full bg-mist px-2 py-0.5 text-[10px] font-bold text-quiet uppercase">
                    {c.kind === "prescription" ? "Script Upload" : "Pharmacist Consult"}
                  </span>
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[10px] font-extrabold",
                      c.status === "dispensed"
                        ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                        : c.status === "approved"
                        ? "bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300"
                        : c.status === "rejected"
                        ? "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300"
                        : "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300"
                    )}
                  >
                    {c.status.toUpperCase()}
                  </span>
                </div>

                <p className="mt-1 text-xs text-body">
                  Patient: <strong className="font-bold">{c.customerName}</strong> ({c.customerPhone}) · Chemist: {c.storeName}
                </p>

                {c.symptoms && (
                  <p className="mt-1 text-xs text-quiet italic bg-surface2 p-2 rounded-(--radius-sm)">
                    Reported symptoms: “{c.symptoms}”
                  </p>
                )}

                {c.pharmacistNote && (
                  <p className="mt-1 text-xs text-body font-medium">
                    Pharmacist note: “{c.pharmacistNote}”
                  </p>
                )}

                {c.orderId && (
                  <p className="mt-1 text-xs text-quiet">
                    Converted to delivery order #{c.orderId}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {c.prescriptionImage && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setPreviewScript(c.prescriptionImage)}
                  >
                    <Eye className="h-3.5 w-3.5" /> View Script
                  </Button>
                )}
                {c.status === "pending" && (
                  <>
                    <Button
                      size="sm"
                      onClick={() => act("consultStatus", { id: c.id, status: "approved" })}
                    >
                      Approve Consult
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="!text-rose-600"
                      onClick={() => act("consultStatus", { id: c.id, status: "rejected", note: "Flagged by Admin" })}
                    >
                      Flag / Reject
                    </Button>
                  </>
                )}
              </div>
            </div>
          </div>
        ))}
        {list.length === 0 && <EmptyState className="my-6" title="No consultations found" sub="All clear!" />}
      </div>

      {/* Prescription Script Image Preview Modal */}
      {previewScript && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-(--radius-lg) border border-edge bg-surface p-5 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-edge">
              <h3 className="font-display text-sm font-extrabold">Prescription Doctor Script Preview</h3>
              <button onClick={() => setPreviewScript(null)} className="text-quiet hover:text-body">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-3 flex justify-center overflow-hidden rounded-(--radius-md) bg-black">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={previewScript} alt="Uploaded prescription" className="max-h-[60vh] object-contain" />
            </div>
            <div className="mt-4 flex justify-end">
              <Button size="sm" onClick={() => setPreviewScript(null)}>
                Close Preview
              </Button>
            </div>
          </div>
        </div>
      )}
    </Card>
  );
}

/* ================= TAB 8: COMMUNITY & SERVICES MODERATION ================= */

function CommunityTab({ data, act }: { data: AData; act: (a: string, p?: Record<string, unknown>) => Promise<boolean> }) {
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
          placeholder="Search by listing title or seller phone…"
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
                  {l.category} · {l.zoneName} · By {l.sellerName} ({l.sellerPhone}) · {timeAgo(l.createdAt)}
                </p>
                {l.sellerUserId && (
                  <p className="text-[10px] font-extrabold text-faint mt-0.5">
                    Owner: #{l.sellerUserId} · {l.sellerNameFromAccount || l.sellerName}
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

function DealsTabAdmin({ data, act }: { data: AData; act: (a: string, p?: Record<string, unknown>) => Promise<boolean> }) {
  return (
    <Card className="p-5">
      <PanelHead
        title="Live Deals Curation"
        sub="Vendors submit flash discounts. Feature the best offers on the homepage banner carousel."
      />
      <ul className="mt-4 space-y-2">
        {data.deals.map((d) => (
          <li key={d.id} className="flex items-center justify-between gap-3 rounded-(--radius-md) border border-edge p-3.5">
            <div className="min-w-0">
              <p className="truncate text-sm font-extrabold">
                {d.productName} <span className="font-normal text-quiet">· {d.storeName}</span>
              </p>
              <p className="mt-0.5 text-xs text-quiet">
                <span className="price font-bold" style={{ color: "var(--km-accent)" }}>
                  {ksh(d.price)}
                </span>
                {" · "}
                {d.sold}/{d.stockLimit} claimed · ends {timeAgo(d.endsAt).replace("ago", "from now")}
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
  );
}

/* ================= TAB 10: CATALOG (ZONES & FLOWS) ================= */

function CatalogTab({ data, act }: { data: AData; act: (a: string, p?: Record<string, unknown>) => Promise<boolean> }) {
  const [zoneName, setZoneName] = useState("");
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
                {t.starters.length > 0 && <> · starters: {t.starters.slice(0, 3).join(", ")}…</>}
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
                    {z.storeCount} stores · /{z.slug}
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
            if (zoneName.trim().length < 2) return;
            const ok = await act("zoneAdd", { name: zoneName.trim() });
            if (ok) setZoneName("");
          }}
          className="mt-4 flex gap-2"
        >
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

function BrandTab({ data, act }: { data: AData; act: (a: string, p?: Record<string, unknown>) => Promise<boolean> }) {
  const [f, setF] = useState(data.settings);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        const ok = await act("saveSettings", f);
        setBusy(false);
        if (ok) {
          setSaved(true);
          setTimeout(() => setSaved(false), 2000);
        }
      }}
      className="grid gap-4 md:grid-cols-2"
    >
      <Card className="p-5 space-y-3.5">
        <PanelHead title="Identity & Contact" sub="Customer-facing brand details and localized support channel." />
        <Input label="Site name" value={f.siteName} onChange={(v) => setF({ ...f, siteName: v })} />
        <Input label="Tagline" value={f.tagline} onChange={(v) => setF({ ...f, tagline: v })} />
        <Input label="Support WhatsApp (254…)" value={f.whatsapp} onChange={(v) => setF({ ...f, whatsapp: v })} />
        <Input label="M-Pesa Till / Paybill #" value={f.mpesaTill} onChange={(v) => setF({ ...f, mpesaTill: v })} />
        <Input label="Footer Note" value={f.footerNote} onChange={(v) => setF({ ...f, footerNote: v })} multiline />
      </Card>

      <Card className="p-5 space-y-3.5">
        <PanelHead title="Pricing & Visual Style" sub="CSS variables injected dynamically from DB with zero rebuild." />
        <div>
          <label className="block text-[10px] font-extrabold uppercase tracking-wider text-quiet">
            Platform Commission Rate (%)
          </label>
          <input
            type="number"
            min={0}
            max={50}
            value={f.commission}
            onChange={(e) => setF({ ...f, commission: Number(e.target.value) })}
            className="admin-in mt-1.5 w-full font-bold"
          />
          <p className="mt-1 text-[11px] text-quiet">Applied to all merchant store order subtotals.</p>
        </div>

        <ColorInput label="Primary brand color" value={f.primary} onChange={(v) => setF({ ...f, primary: v })} />
        <ColorInput label="Accent / highlight color" value={f.accent} onChange={(v) => setF({ ...f, accent: v })} />
        <Input label="Border Radius (e.g. 1rem)" value={f.radius} onChange={(v) => setF({ ...f, radius: v })} />

        <div className="pt-2">
          <Button type="submit" full disabled={busy}>
            {busy ? "Saving settings…" : saved ? "Saved live ✓" : "Save Brand Settings"}
          </Button>
        </div>
      </Card>
    </form>
  );
}

/* ================= TAB 12: HOMEPAGE BUILDER ================= */

function HomepageTab({ data, act }: { data: AData; act: (a: string, p?: Record<string, unknown>) => Promise<boolean> }) {
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [image, setImage] = useState("");
  const [ctaText, setCtaText] = useState("");
  const [ctaLink, setCtaLink] = useState("/");

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Card className="p-5">
        <PanelHead title="Homepage Sections" sub="Turn sections on/off or reorder them." />
        <ul className="mt-3.5 space-y-2">
          {data.sections.map((s, idx) => (
            <li key={s.key} className="flex items-center justify-between gap-2 rounded-(--radius-sm) border border-edge p-2.5">
              <span className="text-sm font-bold">{s.label}</span>
              <div className="flex items-center gap-1">
                <IconBtn label="Up" onClick={() => act("sectionMove", { key: s.key, dir: -1 })} disabled={idx === 0}>
                  ↑
                </IconBtn>
                <IconBtn
                  label="Down"
                  onClick={() => act("sectionMove", { key: s.key, dir: 1 })}
                  disabled={idx === data.sections.length - 1}
                >
                  ↓
                </IconBtn>
                <button
                  onClick={() => act("sectionToggle", { key: s.key })}
                  className={cn(
                    "tap ml-1 rounded-full px-3 py-1.5 text-[11px] font-extrabold transition",
                    s.isEnabled
                      ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                      : "bg-mist text-quiet"
                  )}
                >
                  {s.isEnabled ? "On" : "Off"}
                </button>
              </div>
            </li>
          ))}
        </ul>
      </Card>

      <div className="space-y-4">
        <Card className="p-5">
          <PanelHead title="Carousel Banners" sub="Scheduled promotional slides on the customer homepage." />
          <ul className="mt-3.5 space-y-2">
            {data.banners.map((b) => (
              <li key={b.id} className="flex items-center gap-3 rounded-(--radius-sm) border border-edge p-2.5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={b.image} alt="" className="h-10 w-16 shrink-0 rounded-(--radius-xs) object-cover" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold">{b.title}</p>
                  <p className="truncate text-[11px] text-quiet">
                    {b.ctaText} → {b.ctaLink} · {b.isActive ? "live" : "paused"}
                  </p>
                </div>
                <IconBtn label="Toggle" onClick={() => act("bannerToggle", { id: b.id })}>
                  {b.isActive ? <Check className="h-3.5 w-3.5" /> : <X className="h-3.5 w-3.5" />}
                </IconBtn>
                <IconBtn label="Delete" onClick={() => act("bannerDelete", { id: b.id })}>
                  <Trash2 className="h-3.5 w-3.5" />
                </IconBtn>
              </li>
            ))}
            {data.banners.length === 0 && <li className="text-sm text-quiet">No banners yet.</li>}
          </ul>
        </Card>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!title.trim()) return;
            const ok = await act("bannerAdd", {
              title: title.trim(),
              subtitle: subtitle.trim(),
              image: image.trim() || "/img/p19138180-1600x760.jpeg",
              ctaText: ctaText.trim() || "Explore",
              ctaLink: ctaLink.trim() || "/",
            });
            if (ok) {
              setTitle("");
              setSubtitle("");
              setImage("");
              setCtaText("");
              setCtaLink("/");
            }
          }}
          className="rounded-(--radius-lg) border border-dashed border-line2 bg-surface p-5"
        >
          <p className="flex items-center gap-1.5 text-sm font-extrabold">
            <Plus className="h-4 w-4" /> Add Promotional Banner
          </p>
          <div className="mt-3 space-y-2.5">
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Title — e.g. Mtaani Fridays"
              className="admin-in"
              required
            />
            <input
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              placeholder="Subtitle"
              className="admin-in"
            />
            <input
              value={image}
              onChange={(e) => setImage(e.target.value)}
              placeholder="Image URL (optional)"
              className="admin-in"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <input
                value={ctaText}
                onChange={(e) => setCtaText(e.target.value)}
                placeholder="CTA label (e.g. Shop Now)"
                className="admin-in"
              />
              <input
                value={ctaLink}
                onChange={(e) => setCtaLink(e.target.value)}
                placeholder="/store/baraka-shop"
                className="admin-in"
              />
            </div>
          </div>
          <Button type="submit" full className="mt-3.5">
            Publish Banner
          </Button>
        </form>
      </div>
    </div>
  );
}

/* ================= UI HELPERS ================= */

function Tile({
  label,
  value,
  sub,
  icon,
  hot,
  accent,
}: {
  label: string;
  value: string;
  sub?: string;
  icon?: React.ReactNode;
  hot?: boolean;
  accent?: boolean;
}) {
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-(--radius-lg) border p-4 shadow-xs",
        hot
          ? "border-amber-200 bg-amber-50 dark:border-amber-500/30 dark:bg-amber-500/10"
          : "border-edge bg-surface"
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-[10px] font-extrabold uppercase tracking-wider text-quiet">{label}</p>
        {icon && (
          <span className={cn("shrink-0", hot ? "text-amber-600 dark:text-amber-300" : "text-faint")} aria-hidden>
            {icon}
          </span>
        )}
      </div>
      <p
        className={cn(
          "price font-display mt-2 text-xl font-extrabold leading-none",
          accent && "text-[color:var(--km-accent)]"
        )}
      >
        {value}
      </p>
      {sub && <p className="mt-1.5 text-[11px] font-semibold text-quiet">{sub}</p>}
    </div>
  );
}

function PanelHead({
  title,
  sub,
  action,
}: {
  title: string;
  sub?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <h3 className="font-display text-base font-extrabold tracking-tight">{title}</h3>
        {sub && <p className="mt-1 text-xs leading-relaxed text-quiet">{sub}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

function Input({
  label,
  value,
  onChange,
  multiline,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  multiline?: boolean;
}) {
  return (
    <label className="block">
      <span className="text-[10px] font-extrabold uppercase tracking-wider text-quiet">{label}</span>
      {multiline ? (
        <textarea value={value} onChange={(e) => onChange(e.target.value)} rows={2} className="admin-in mt-1.5" />
      ) : (
        <input value={value} onChange={(e) => onChange(e.target.value)} className="admin-in mt-1.5" />
      )}
    </label>
  );
}

function ColorInput({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="flex items-center justify-between gap-3">
      <span className="text-[10px] font-extrabold uppercase tracking-wider text-quiet">{label}</span>
      <span className="flex items-center gap-2">
        <span className="price text-xs font-bold text-quiet">{value}</span>
        <input
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="h-9 w-12 cursor-pointer rounded-(--radius-xs) border border-edge bg-surface p-1"
        />
      </span>
    </label>
  );
}

function IconBtn({
  children,
  onClick,
  label,
  disabled,
}: {
  children: React.ReactNode;
  onClick: () => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className="tap rounded-(--radius-xs) border border-edge p-1.5 text-quiet transition hover:text-body disabled:opacity-30"
    >
      {children}
    </button>
  );
}
