"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  User2,
  MapPin,
  Heart,
  Package,
  Bell,
  Settings,
  LogOut,
  ChevronRight,
  Phone,
  Mail,
  Star,
  X,
  Store,
  Building,
  Bike,
  ShieldCheck,
  Menu,
  Plus,
  Flag,
  CalendarDays,
  Check,
  Loader2,
  KeyRound,
  Trash2,
  Eye,
  EyeOff,
  Lock,
} from "lucide-react";
import { Badge, Button, Card, Field, Notice, inputCls } from "@/components/ui";
import { cn } from "@/lib/utils";
import { formatDob, isAdultDob, isValidEmail, maxDobForAdult, SEX_OPTIONS } from "@/lib/identity";
import { useCart } from "@/components/cart/CartContext";
import { useWishlist } from "@/components/wishlist/WishlistContext";

type Tab =
  | "profile"
  | "addresses"
  | "orders"
  | "favourites"
  | "notifications"
  | "reviews"
  | "posts"
  | "security"
  | "settings";

interface NavItem {
  key: Tab;
  label: string;
  icon: React.ReactNode;
}

const CUSTOMER_NAV: NavItem[] = [
  { key: "profile", label: "Profile", icon: <User2 className="h-4 w-4" /> },
  { key: "addresses", label: "Addresses", icon: <MapPin className="h-4 w-4" /> },
  { key: "orders", label: "Orders", icon: <Package className="h-4 w-4" /> },
  { key: "favourites", label: "Favourites", icon: <Heart className="h-4 w-4" /> },
  { key: "notifications", label: "Notifications", icon: <Bell className="h-4 w-4" /> },
  { key: "reviews", label: "My reviews", icon: <Star className="h-4 w-4" /> },
  { key: "posts", label: "My posts", icon: <Flag className="h-4 w-4" /> },
  { key: "security", label: "Security", icon: <ShieldCheck className="h-4 w-4" /> },
  { key: "settings", label: "Settings", icon: <Settings className="h-4 w-4" /> },
];

const STAFF_NAV: NavItem[] = [
  { key: "profile", label: "Profile", icon: <User2 className="h-4 w-4" /> },
  { key: "orders", label: "Orders", icon: <Package className="h-4 w-4" /> },
  { key: "security", label: "Security", icon: <ShieldCheck className="h-4 w-4" /> },
  { key: "settings", label: "Settings", icon: <Settings className="h-4 w-4" /> },
];

/* In admin view the account shows only what matters to running the platform;
   in customer view it shows the full customer account so the admin can test. */
const ADMIN_NAV: NavItem[] = [
  { key: "profile", label: "Profile", icon: <User2 className="h-4 w-4" /> },
  { key: "security", label: "Security", icon: <ShieldCheck className="h-4 w-4" /> },
  { key: "settings", label: "Settings", icon: <Settings className="h-4 w-4" /> },
];

interface ProfileUser {
  id: number;
  name: string;
  phone: string;
  email: string | null;
  sex: string | null;
  dateOfBirth: string | null;
  role: string;
}

function roleLabel(role: string) {
  return role === "admin"
    ? "Super admin"
    : role === "vendor"
      ? "Vendor"
      : role === "rider"
        ? "Rider"
        : role === "landlord"
          ? "Landlord"
          : "Customer";
}

export function AccountClient({
  user,
  adminView,
}: {
  user: ProfileUser;
  adminView?: "admin" | "customer" | "rider";
}) {
  const [tab, setTab] = useState<Tab>("profile");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [signedOut, setSignedOut] = useState(false);

  const isAdminUser = user.role === "admin";
  const viewMode = isAdminUser ? (adminView ?? "admin") : "customer";
  const navItems = isAdminUser
    ? viewMode === "customer"
      ? CUSTOMER_NAV
      : ADMIN_NAV
    : user.role === "rider"
      ? STAFF_NAV
      : CUSTOMER_NAV;

  /* If the active tab is hidden in this view (e.g. switched to admin view while
     on Orders), fall back to Profile. */
  useEffect(() => {
    if (!navItems.some((t) => t.key === tab)) setTab("profile");
  }, [navItems, tab]);

  const closeDrawer = () => setDrawerOpen(false);

  const onSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await fetch("/api/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "logout" }) });
    } catch {
      /* still show success — the cookie may already be expired */
    }
    setSignedOut(true);
    window.setTimeout(() => {
      window.location.href = "/";
    }, 900);
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-6">
      {(signingOut || signedOut) && (
        <div className="fixed inset-0 z-[90] flex flex-col items-center justify-center bg-ink/55 backdrop-blur-sm">
          <div className="anim-pop flex flex-col items-center rounded-(--radius-xl) bg-surface px-8 py-8 shadow-2xl">
            {signedOut ? (
              <>
                <span className="flex h-14 w-14 items-center justify-center rounded-full bg-ink">
                  <Check className="h-7 w-7 text-white" />
                </span>
                <p className="font-display mt-4 text-lg font-extrabold">Logged out</p>
                <p className="mt-1 text-sm text-quiet">See you soon!</p>
              </>
            ) : (
              <>
                <Loader2 className="anim-spin h-10 w-10" style={{ color: "var(--km-primary)" }} />
                <p className="font-display mt-4 text-lg font-extrabold">Signing you out…</p>
              </>
            )}
          </div>
        </div>
      )}
      {/* top bar */}
      <div className="mb-6">
        <div className="flex items-center justify-between gap-3 px-1">
          <button
            onClick={() => setDrawerOpen((o) => !o)}
            className="tap flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-edge bg-surface transition hover:bg-mist"
            aria-label="Open account menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full tint-brand text-sm font-extrabold">
              {user.name.trim().charAt(0).toUpperCase() || <User2 className="h-5 w-5" />}
            </span>
            <div className="min-w-0">
              <h1 className="font-display truncate text-lg font-extrabold tracking-tight">{user.name}</h1>
              <p className="text-[11px] font-bold uppercase tracking-wider text-quiet">
                {roleLabel(user.role)}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* slide-over drawer */}
      {drawerOpen && (
        <>
          <div
            className="fixed inset-0 z-[60] bg-black/40 backdrop-blur-sm"
            onClick={closeDrawer}
            aria-hidden="true"
          />
          <aside
            className="fixed inset-y-0 left-0 z-[70] w-[280px] max-w-full bg-surface border-r border-edge shadow-2xl flex flex-col"
            aria-label="Account menu"
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-edge">
              <h2 className="font-display text-base font-extrabold">Account</h2>
              <button onClick={closeDrawer} className="tap text-quiet transition hover:text-body">
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto px-4 py-3 space-y-1">
              {navItems.map((t) => (
                <button
                  key={t.key}
                  onClick={() => { setTab(t.key); closeDrawer(); }}
                  className={`tap flex w-full items-center gap-3 rounded-(--radius-md) px-3 py-2.5 text-sm font-bold transition ${tab === t.key ? "text-white" : "text-quiet hover:bg-surface"}`}
                  style={tab === t.key ? { background: "var(--km-primary)" } : undefined}
                >
                  {t.icon} {t.label}
                </button>
              ))}
              {(user.role === "vendor" || user.role === "landlord") && (
                <Link
                  href={user.role === "vendor" ? "/vendor" : "/housing"}
                  onClick={closeDrawer}
                  className="tap flex w-full items-center gap-3 rounded-(--radius-md) px-3 py-2.5 text-sm font-bold transition hover:bg-surface"
                >
                  {user.role === "vendor" ? <Store className="h-4 w-4" /> : <Building className="h-4 w-4" />}
                  {user.role === "vendor" ? "Vendor Dashboard" : "My Properties"}
                  <ChevronRight className="ml-auto h-3.5 w-3.5 text-faint" />
                </Link>
              )}
              {isAdminUser && viewMode === "admin" && (
                <Link
                  href="/admin"
                  onClick={closeDrawer}
                  className="tap flex w-full items-center gap-3 rounded-(--radius-md) px-3 py-2.5 text-sm font-bold transition hover:bg-surface"
                >
                  <ShieldCheck className="h-4 w-4" /> Admin Control Centre
                  <ChevronRight className="ml-auto h-3.5 w-3.5 text-faint" />
                </Link>
              )}
              {isAdminUser && viewMode === "rider" && (
                <Link
                  href="/rider"
                  onClick={closeDrawer}
                  className="tap flex w-full items-center gap-3 rounded-(--radius-md) px-3 py-2.5 text-sm font-bold transition hover:bg-surface"
                >
                  <Bike className="h-4 w-4" /> Rider Dashboard
                  <ChevronRight className="ml-auto h-3.5 w-3.5 text-faint" />
                </Link>
              )}
              {!isAdminUser && user.role === "rider" && (
                <Link
                  href="/rider"
                  onClick={closeDrawer}
                  className="tap flex w-full items-center gap-3 rounded-(--radius-md) px-3 py-2.5 text-sm font-bold transition hover:bg-surface"
                >
                  <Bike className="h-4 w-4" /> Rider Dashboard
                  <ChevronRight className="ml-auto h-3.5 w-3.5 text-faint" />
                </Link>
              )}
              <button
                onClick={onSignOut}
                disabled={signingOut}
                className="tap mt-3 flex w-full items-center gap-2.5 rounded-(--radius-md) px-3 py-2.5 text-sm font-bold text-destructive transition hover:bg-rose-50 dark:hover:bg-rose-500/10 disabled:opacity-60"
              >
                {signingOut ? <Loader2 className="anim-spin h-4 w-4" /> : <LogOut className="h-4 w-4" />}
                {signingOut ? "Signing out…" : "Sign out"}
              </button>
            </nav>
          </aside>
        </>
      )}

      {/* content */}
      <div>
        {tab === "profile" && <ProfilePanel user={user} />}
        {tab === "addresses" && <AddressesPanel />}
        {tab === "orders" && <OrdersPanel phone={user.phone} />}
        {tab === "favourites" && <FavouritesPanel />}
        {tab === "notifications" && <NotificationsPanel />}
        {tab === "reviews" && (
          <Card className="p-6">
            <h2 className="font-display text-lg font-extrabold">My reviews</h2>
            <p className="mt-2 text-sm text-quiet">View and manage your past reviews, and leave reviews for recent orders.</p>
            <Link href="/account/reviews" className="mt-4 inline-flex items-center gap-2 text-sm font-bold" style={{ color: "var(--km-primary)" }}>
              Open reviews <ChevronRight className="h-4 w-4" />
            </Link>
          </Card>
        )}
        {tab === "posts" && <MyPosts userId={user.id} phone={user.phone} name={user.name} />}
        {tab === "security" && <SecurityPanel user={user} />}
        {tab === "settings" && <SettingsPanel />}
      </div>
    </div>
  );
}

/* ---------------- Orders (inline history) ---------------- */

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

function OrdersPanel({ phone }: { phone: string }) {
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
        if (!cancelled) setError("Network problem — check your connection.");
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
                    <p className="mt-0.5 truncate text-xs text-quiet">{o.storeName} · {new Date(o.createdAt).toLocaleDateString()}</p>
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

function FavouritesPanel() {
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

function SettingsPanel() {
  const [theme, setTheme] = useState<"light" | "dark" | "auto">("auto");
  const [language, setLanguage] = useState<"en" | "sw">("en");

  useEffect(() => {
    try {
      const saved = localStorage.getItem("km_theme_pref");
      if (saved === "light" || saved === "dark" || saved === "auto") setTheme(saved);
      const lang = localStorage.getItem("km_lang");
      if (lang === "sw" || lang === "en") setLanguage(lang);
    } catch {
      /* ignore */
    }
  }, []);

  const applyTheme = (next: "light" | "dark" | "auto") => {
    setTheme(next);
    try {
      localStorage.setItem("km_theme_pref", next);
      const dark = next === "dark" || (next === "auto" && window.matchMedia("(prefers-color-scheme: dark)").matches);
      document.documentElement.classList.toggle("dark", dark);
      if (next === "light" || next === "dark") localStorage.setItem("km_theme", next);
    } catch {
      /* ignore */
    }
  };

  const applyLanguage = (next: "en" | "sw") => {
    setLanguage(next);
    try {
      localStorage.setItem("km_lang", next);
      document.documentElement.lang = next;
    } catch {
      /* ignore */
    }
  };

  return (
    <Card className="p-6">
      <h2 className="font-display text-lg font-extrabold">Settings</h2>
      <div className="mt-4 space-y-3 text-sm">
        <div className="flex items-center justify-between gap-3 rounded-(--radius-md) border border-edge p-3">
          <div>
            <p className="font-semibold">Dark mode</p>
            <p className="text-xs text-quiet">Auto follows your device.</p>
          </div>
          <div className="flex gap-1.5">
            {(["light", "dark", "auto"] as const).map((m) => (
              <button
                key={m}
                onClick={() => applyTheme(m)}
                className={cn(
                  "tap rounded-full border px-3 py-1.5 text-xs font-extrabold capitalize transition",
                  theme === m ? "border-transparent bg-ink text-white" : "border-edge text-quiet hover:border-(--km-primary)/40"
                )}
              >
                {m}
              </button>
            ))}
          </div>
        </div>
        <div className="flex items-center justify-between gap-3 rounded-(--radius-md) border border-edge p-3">
          <div>
            <p className="font-semibold">Language</p>
            <p className="text-xs text-quiet">Saved on this device. Full Kiswahili is rolling out.</p>
          </div>
          <div className="flex gap-1.5">
            {([
              { value: "en" as const, label: "English" },
              { value: "sw" as const, label: "Kiswahili" },
            ]).map((o) => (
              <button
                key={o.value}
                onClick={() => applyLanguage(o.value)}
                className={cn(
                  "tap rounded-full border px-3 py-1.5 text-xs font-extrabold transition",
                  language === o.value ? "border-transparent bg-ink text-white" : "border-edge text-quiet hover:border-(--km-primary)/40"
                )}
              >
                {o.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </Card>
  );
}

/* ---------------- Addresses (saved delivery addresses) ---------------- */

interface Address {
  id: number;
  label: string;
  street: string;
  zoneId: number | null;
  zoneName: string;
  lat: string | null;
  lng: string | null;
  notes: string | null;
  isDefault: boolean;
  createdAt: string;
}

function AddressesPanel() {
  const [items, setItems] = useState<Address[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Address | null>(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ label: "Home", street: "", notes: "" });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/addresses", { cache: "no-store" });
        const json = await res.json();
        if (!cancelled) {
          if (json.ok) setItems(json.data);
          else setError(json.error ?? "Could not load your addresses.");
        }
      } catch {
        if (!cancelled) setError("Network problem — check your connection.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const openAdd = () => {
    setEditing(null);
    setForm({ label: "Home", street: "", notes: "" });
    setFormOpen(true);
  };

  const openEdit = (a: Address) => {
    setEditing(a);
    setForm({ label: a.label, street: a.street, notes: a.notes ?? "" });
    setFormOpen(true);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.street.trim().length < 3) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(editing ? `/api/addresses/${editing.id}` : "/api/addresses", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!json.ok) {
        setError(json.error ?? "Could not save this address.");
        return;
      }
      if (editing) {
        setItems((prev) =>
          prev.map((a) =>
            a.id === editing.id ? { ...a, label: json.data.label, street: json.data.street, notes: json.data.notes } : a
          )
        );
      } else {
        setItems((prev) => [...prev, json.data]);
      }
      setFormOpen(false);
    } catch {
      setError("Network problem — check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  const setDefault = async (a: Address) => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/addresses/${a.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isDefault: true }),
      });
      const json = await res.json();
      if (!json.ok) {
        setError(json.error ?? "Could not set this as default.");
        return;
      }
      setItems((prev) => prev.map((x) => ({ ...x, isDefault: x.id === a.id })));
    } catch {
      setError("Network problem — check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  const remove = async (a: Address) => {
    if (!window.confirm(`Delete "${a.label}: ${a.street}"?`)) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/addresses/${a.id}`, { method: "DELETE" });
      if (res.ok) {
        setItems((prev) => prev.filter((x) => x.id !== a.id));
      } else {
        setError("Could not delete this address.");
      }
    } catch {
      setError("Network problem — check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="p-6">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-lg font-extrabold">Saved addresses</h2>
        <Button size="sm" onClick={openAdd}>
          <Plus className="h-4 w-4" /> Add new
        </Button>
      </div>
      <p className="mt-1 text-xs text-quiet">Pick one at checkout instead of typing it every time.</p>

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
          <MapPin className="mx-auto h-8 w-8 text-faint" />
          <p className="mt-2 text-sm font-bold">No saved addresses yet</p>
          <p className="mt-1 text-xs text-quiet">Add the places you get deliveries to — Home, Work, Mama's, and checkout gets faster.</p>
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          {items.map((a) => (
            <div key={a.id} className="flex flex-wrap items-center gap-3 rounded-(--radius-md) border border-edge p-4">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full tint-brand">
                <MapPin className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2 text-sm font-extrabold">
                  {a.label}
                  {a.isDefault && <Badge tone="brand">Default</Badge>}
                </p>
                <p className="mt-0.5 truncate text-sm text-quiet">{a.street}{a.zoneName ? ` · ${a.zoneName}` : ""}</p>
                {a.notes && <p className="mt-0.5 text-xs text-faint">{a.notes}</p>}
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-2">
                {!a.isDefault && (
                  <button onClick={() => setDefault(a)} disabled={busy} className="tap text-xs font-bold text-quiet transition hover:text-body disabled:opacity-50">
                    Set as default
                  </button>
                )}
                <button
                  onClick={() => openEdit(a)}
                  className="tap rounded-full border border-edge px-3 py-1.5 text-xs font-extrabold transition hover:border-(--km-primary)/40"
                >
                  Edit
                </button>
                <button
                  onClick={() => remove(a)}
                  disabled={busy}
                  className="tap rounded-full border border-edge px-3 py-1.5 text-xs font-extrabold text-danger transition hover:border-danger/40 disabled:opacity-50"
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {formOpen && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/40 backdrop-blur-sm p-4" onClick={() => setFormOpen(false)}>
          <form
            onSubmit={save}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-(--radius-lg) border border-edge bg-surface p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-extrabold">{editing ? "Edit address" : "New address"}</h3>
              <button type="button" onClick={() => setFormOpen(false)} className="tap text-quiet transition hover:text-body" aria-label="Close">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-4 space-y-4">
              <Field label="Label">
                <input
                  value={form.label}
                  onChange={(e) => setForm({ ...form, label: e.target.value })}
                  placeholder="Home"
                  className={inputCls}
                  required
                />
              </Field>
              <Field label="Street / estate / building">
                <input
                  value={form.street}
                  onChange={(e) => setForm({ ...form, street: e.target.value })}
                  placeholder="e.g. Block A, Rafiki School road, near roundabout"
                  className={inputCls}
                  required
                />
              </Field>
              <Field label="Delivery notes (optional)">
                <input
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Gate colour, landmark, call on arrival…"
                  className={inputCls}
                />
              </Field>
            </div>
            <div className="mt-5 flex gap-2">
              <Button type="button" variant="outline" onClick={() => setFormOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" size="lg" full disabled={busy || form.street.trim().length < 3}>
                {busy ? (
                  <>
                    <Loader2 className="anim-spin h-4 w-4" /> Saving…
                  </>
                ) : (
                  "Save address"
                )}
              </Button>
            </div>
          </form>
        </div>
      )}
    </Card>
  );
}

/* ---------------- Notifications (order updates, alerts) ---------------- */

interface Notif {
  id: number;
  title: string;
  body: string | null;
  link: string | null;
  isRead: boolean;
  createdAt: string;
}

function NotificationsPanel() {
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
      setError("Network problem — check your connection.");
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

function ProfilePanel({ user }: { user: ProfileUser }) {
  const router = useRouter();
  const [form, setForm] = useState({
    name: user.name,
    phone: user.phone,
    email: user.email ?? "",
    sex: user.sex ?? "",
    dateOfBirth: user.dateOfBirth ?? "",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const adult = form.dateOfBirth !== "" && isAdultDob(form.dateOfBirth);
  const emailOk = form.email === "" || isValidEmail(form.email);
  const phoneOk = form.phone.replace(/\D/g, "").length >= 10;
  const canSave = form.name.trim().length >= 2 && phoneOk && form.email !== "" && emailOk && form.sex !== "" && adult;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!canSave) return;
    setBusy(true);
    setError(null);
    setSaved(false);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!json.ok) {
        setError(json.error ?? "Could not save your changes.");
        return;
      }
      const u = json.data.user;
      setForm({
        name: u.name,
        phone: u.phone,
        email: u.email ?? "",
        sex: u.sex ?? "",
        dateOfBirth: u.dateOfBirth ?? "",
      });
      setSaved(true);
      router.refresh();
    } catch {
      setError("Network problem — check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="p-6 md:p-7">
      <div className="flex flex-wrap items-center gap-4">
        <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full tint-brand font-display text-xl font-extrabold">
          {(form.name || user.name).trim().charAt(0).toUpperCase() || <User2 className="h-7 w-7" />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="eyebrow">{roleLabel(user.role)}</p>
          <h2 className="font-display truncate text-xl font-extrabold">{form.name || user.name}</h2>
          <div className="mt-2 flex flex-wrap gap-2">
            <Badge tone={adult ? "positive" : "warn"}>
              <ShieldCheck className="h-3 w-3" /> {adult ? "18+ verified" : "Age check pending"}
            </Badge>
            <Badge tone="neutral">
              <Mail className="h-3 w-3" /> {form.email || "Email not set"}
            </Badge>
          </div>
        </div>
      </div>

      <form onSubmit={save} className="mt-6 space-y-5 border-t border-edge pt-6">
        {error && (
          <Notice icon={<ShieldCheck className="h-4 w-4" />}>{error}</Notice>
        )}
        {saved && (
          <Notice tone="brand" icon={<Check className="h-4 w-4" />}>
            Profile saved. You can sign in with <b>either</b> your email or phone number.
          </Notice>
        )}

        <div>
          <h3 className="text-sm font-extrabold">Personal details</h3>
          <p className="mt-0.5 text-xs text-quiet">
            Keep this accurate — vendors and riders use it to reach you.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Full name">
            <input
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className={inputCls}
              autoComplete="name"
              placeholder="Kiprop arap"
            />
          </Field>

          <Field label="Phone number">
            <input
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className={inputCls}
              inputMode="tel"
              autoComplete="tel"
              placeholder="0722 123 456"
            />
          </Field>

          <Field label="Email address">
            <input
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className={inputCls}
              inputMode="email"
              autoComplete="email"
              placeholder="you@example.com"
            />
            {!emailOk && (
              <p className="mt-1 text-[10px] text-rose-600 dark:text-rose-400">
                Enter a valid email address.
              </p>
            )}
          </Field>

          <Field label="Date of birth">
            <input
              type="date"
              value={form.dateOfBirth}
              max={maxDobForAdult()}
              onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })}
              className={inputCls}
            />
            <p
              className={cn(
                "mt-1 text-[10px]",
                form.dateOfBirth && !adult ? "text-rose-600 dark:text-rose-400" : "text-faint"
              )}
            >
              {form.dateOfBirth && !adult
                ? "You must be 18 or older to use KijijiMall."
                : "Used only to confirm you are 18+."}
            </p>
          </Field>

          <Field label="Sex">
            <select
              value={form.sex}
              onChange={(e) => setForm({ ...form, sex: e.target.value })}
              className={inputCls}
            >
              <option value="" disabled>
                Select…
              </option>
              {SEX_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </Field>

          <div className="flex items-start gap-3 rounded-(--radius-md) border border-edge bg-mist/50 p-4">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full tint-brand">
              <ShieldCheck className="h-4 w-4" />
            </span>
            <div>
              <p className="text-xs font-extrabold">How you sign in</p>
              <p className="mt-1 text-[11px] leading-relaxed text-quiet">
                Use <b className="text-body">either</b> your phone number or your email — both work with
                the same password. Date of birth: <b className="text-body">{formatDob(form.dateOfBirth)}</b>.
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-edge pt-4">
          <p className="flex items-center gap-1.5 text-[11px] text-faint">
            <CalendarDays className="h-3.5 w-3.5" /> Your details stay private and are never sold.
          </p>
          <Button type="submit" size="lg" disabled={busy || !canSave}>
            {busy ? (
              <>
                <Loader2 className="anim-spin h-4 w-4" /> Saving…
              </>
            ) : (
              <>
                <Check className="h-4 w-4" /> Save changes
              </>
            )}
          </Button>
        </div>
      </form>
    </Card>
  );
}

/* ---------------- Security (password + account deletion) ---------------- */

function SecurityPanel({ user }: { user: ProfileUser }) {
  /* ---- change password ---- */
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pwError, setPwError] = useState<string | null>(null);
  const [pwSaved, setPwSaved] = useState(false);

  const pwReady = next.length >= 8 && next === confirm;

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    if (!pwReady) return;
    setBusy(true);
    setPwError(null);
    setPwSaved(false);
    try {
      const res = await fetch("/api/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword: current, newPassword: next }),
      });
      const json = await res.json();
      if (!json.ok) {
        setPwError(json.error ?? "Could not change your password.");
        return;
      }
      setCurrent("");
      setNext("");
      setConfirm("");
      setPwSaved(true);
    } catch {
      setPwError("Network problem — check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  /* ---- delete account ---- */
  const [openDelete, setOpenDelete] = useState(false);
  const [typing, setTyping] = useState("");
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleted, setDeleted] = useState(false);

  const confirmed = typing === user.name || typing === "DELETE";

  async function deleteAccount() {
    if (!confirmed) return;
    setDeleteBusy(true);
    setDeleteError(null);
    try {
      const res = await fetch("/api/password", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmation: typing }),
      });
      const json = await res.json();
      if (!json.ok) {
        setDeleteError(json.error ?? "Could not delete your account.");
        return;
      }
      setDeleted(true);
      window.location.href = "/";
    } catch {
      setDeleteError("Network problem — check your connection and try again.");
    } finally {
      setDeleteBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* change password */}
      <Card className="p-6">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full tint-brand">
            <KeyRound className="h-5 w-5" />
          </span>
          <div>
            <h2 className="font-display text-lg font-extrabold">Change password</h2>
            <p className="mt-0.5 text-xs text-quiet">
              Use a new password you don&apos;t reuse anywhere else. You&apos;ll stay signed in.
            </p>
          </div>
        </div>

        <form onSubmit={changePassword} className="mt-5 grid gap-4 sm:grid-cols-3">
          <Field label="Current password">
            <div className="relative">
              <Lock className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" />
              <input
                type={show ? "text" : "password"}
                value={current}
                onChange={(e) => setCurrent(e.target.value)}
                className={cn(inputCls, "pl-11")}
                placeholder="••••••••"
                autoComplete="current-password"
              />
            </div>
          </Field>

          <Field label="New password">
            <input
              type={show ? "text" : "password"}
              value={next}
              onChange={(e) => setNext(e.target.value)}
              className={inputCls}
              placeholder="At least 8 characters"
              autoComplete="new-password"
            />
            <p className={cn("mt-1 text-[10px]", next && next.length < 8 ? "text-rose-600 dark:text-rose-400" : "text-faint")}>
              At least 8 characters.
            </p>
          </Field>

          <Field label="Confirm new password">
            <div className="relative">
              <input
                type={show ? "text" : "password"}
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                className={cn(inputCls, "pr-11")}
                placeholder="••••••••"
                autoComplete="new-password"
              />
              <button
                type="button"
                onClick={() => setShow((v) => !v)}
                className="tap absolute right-4 top-1/2 -translate-y-1/2 text-faint transition hover:text-body"
                aria-label={show ? "Hide passwords" : "Show passwords"}
              >
                {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {confirm && confirm !== next && (
              <p className="mt-1 text-[10px] text-rose-600 dark:text-rose-400">Passwords don&apos;t match.</p>
            )}
          </Field>

          <div className="flex flex-wrap items-center gap-3 sm:col-span-3">
            <Button type="submit" size="lg" disabled={busy || !pwReady}>
              {busy ? (
                <>
                  <Loader2 className="anim-spin h-4 w-4" /> Updating…
                </>
              ) : (
                <>
                  <Check className="h-4 w-4" /> Update password
                </>
              )}
            </Button>
            {pwSaved && <Badge tone="positive">Password updated</Badge>}
          </div>
          {pwError && (
            <div className="sm:col-span-3">
              <Notice icon={<ShieldCheck className="h-4 w-4" />}>{pwError}</Notice>
            </div>
          )}
        </form>
      </Card>

      {/* delete account */}
      <Card className="border-rose-200 p-6 dark:border-rose-500/20">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300">
            <Trash2 className="h-5 w-5" />
          </span>
          <div>
            <h2 className="font-display text-lg font-extrabold">Delete account</h2>
            <p className="mt-0.5 text-xs leading-relaxed text-quiet">
              This permanently removes your KijijiMall account, wishlist and posts. It cannot be undone,
              so please be sure. Orders you already placed stay as historical records.
            </p>
          </div>
        </div>

        {!openDelete ? (
          <div className="mt-5">
            <Button
              size="lg"
              onClick={() => {
                setOpenDelete(true);
                setDeleteError(null);
              }}
              className="bg-rose-600 text-white hover:bg-rose-700"
            >
              <Trash2 className="h-4 w-4" /> Delete my account
            </Button>
          </div>
        ) : (
          <div className="mt-5 space-y-4 rounded-(--radius-md) border border-rose-200 bg-rose-50/60 p-4 dark:border-rose-500/20 dark:bg-rose-500/10">
            <p className="text-sm font-semibold text-rose-800 dark:text-rose-200">
              This is permanent. Type your name or DELETE to confirm.
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={`Type "${user.name}" or DELETE`}>
                <input
                  value={typing}
                  onChange={(e) => setTyping(e.target.value)}
                  className={inputCls}
                  placeholder={user.name}
                  autoComplete="off"
                />
              </Field>
              <div className="flex items-end gap-2">
                <Button
                  size="lg"
                  onClick={deleteAccount}
                  disabled={deleteBusy || !confirmed || deleted}
                  className="w-full bg-rose-600 text-white hover:bg-rose-700"
                >
                  {deleteBusy ? (
                    <>
                      <Loader2 className="anim-spin h-4 w-4" /> Deleting…
                    </>
                  ) : (
                    <>
                      <Trash2 className="h-4 w-4" /> Yes, delete my account
                    </>
                  )}
                </Button>
                <Button size="lg" variant="outline" onClick={() => setOpenDelete(false)} disabled={deleteBusy}>
                  Cancel
                </Button>
              </div>
            </div>
            {deleteError && <Notice icon={<ShieldCheck className="h-4 w-4" />}>{deleteError}</Notice>}
          </div>
        )}
      </Card>
    </div>
  );
}

/* ---------------- My posts (customer marketplace listings) ---------------- */

interface Listing {
  id: number;
  title: string;
  description: string | null;
  price: number;
  kind: string;
  category: string;
  condition: string;
  image: string | null;
  isNegotiable: boolean;
  isActive: boolean;
  isSold: boolean;
  createdAt: Date;
}

function MyPosts({ userId, phone, name }: { userId: number; phone: string; name: string }) {
  const [posts, setPosts] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);
  const [openForm, setOpenForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const [form, setForm] = useState({
    title: "",
    description: "",
    price: "",
    category: "Other",
    condition: "Used",
    image: "",
    isNegotiable: false,
    sellerPhone: phone,
    sellerName: name,
  });

  useEffect(() => {
    loadPosts();
  }, []);

  async function loadPosts() {
    setLoading(true);
    try {
      const res = await fetch("/api/my-posts");
      const data = await res.json();
      if (data.ok) setPosts(data.posts);
    } catch {
      setToast("Failed to load your posts");
    } finally {
      setLoading(false);
    }
  }

  async function deletePost(id: number) {
    if (!window.confirm("Delete this post?")) return;
    const res = await fetch(`/api/my-posts/${id}`, { method: "DELETE" });
    if (res.ok) {
      setPosts(posts.filter((p) => p.id !== id));
      setToast("Post deleted");
    } else {
      setToast("Failed to delete post");
    }
  }

  async function createPost(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setToast(null);
    try {
      const res = await fetch("/api/listings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setToast(data.error ?? "Could not create post");
        return;
      }
      setOpenForm(false);
      setForm({ title: "", description: "", price: "", category: "Other", condition: "Used", image: "", isNegotiable: false, sellerPhone: phone, sellerName: name });
      await loadPosts();
      setToast("Post listed — neighbours can contact you");
    } catch {
      setToast("Network error — check your connection");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-lg font-extrabold">My posts</h2>
        <Button size="sm" onClick={() => setOpenForm(true)}>
          <Plus className="h-4 w-4" /> New post
        </Button>
      </div>
      <p className="text-sm text-quiet">
        Post things you are selling — neighbours can call or WhatsApp you directly. KijijiMall is not party to the deal.
      </p>

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-transparent border-t-current" />
        </div>
      ) : posts.length === 0 ? (
        <Card className="p-8 text-center">
          <Flag className="mx-auto h-10 w-10 text-faint" />
          <h3 className="mt-3 font-display text-lg font-extrabold">No posts yet</h3>
          <p className="mt-1 text-sm text-quiet">Tap “New post” to list something you are selling.</p>
        </Card>
      ) : (
        <div className="grid gap-4">
          {posts.map((p) => (
            <div key={p.id} className="rounded-(--radius-md) border border-edge p-4 bg-surface flex items-center gap-3 group hover:border-(--km-primary)/40">
              <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-(--radius-md) bg-mist overflow-hidden">
                {p.image ? (
                  <img src={p.image} alt={p.title} className="h-full w-full object-cover" />
                ) : (
                  <Flag className="h-8 w-8 text-faint" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-semibold truncate">{p.title}</p>
                <p className="text-[11px] text-quiet truncate">{p.category} · {p.condition} · KSh {p.price}</p>
                <div className="mt-2 flex items-center gap-2">
                  <span className={`text-[10px] font-bold rounded-full px-2 py-0.5 ${p.isSold ? "bg-rose-50 text-rose-700 dark:bg-rose-500/20 dark:text-rose-400" : "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-400"}`}>
                    {p.isSold ? "Sold" : p.isActive ? "Active" : "Inactive"}
                  </span>
                  {p.isNegotiable && <span className="text-[10px] font-bold text-amber-700 bg-amber-50 dark:bg-amber-500/20 px-2 py-0.5 rounded-full">Negotiable</span>}
                </div>
              </div>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => deletePost(p.id)}
                  className="tap text-quiet transition hover:text-danger"
                  aria-label="Delete post"
                >
                  <Flag className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {toast && (
        <div className="fixed bottom-4 right-4 z-[70] rounded-(--radius-lg) bg-surface px-5 py-3 shadow-xl">
          <p className="text-sm font-semibold">{toast}</p>
        </div>
      )}

      {/* new-post form */}
      {openForm && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/40 backdrop-blur-sm" onClick={() => setOpenForm(false)}>
          <div className="relative z-[90] w-full max-w-md bg-surface rounded-(--radius-lg) p-5 shadow-2xl max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display text-lg font-extrabold">New post</h3>
              <Button size="sm" onClick={() => setOpenForm(false)} className="text-quiet transition hover:text-body">
                <X className="h-4 w-4" />
              </Button>
            </div>
            <p className="text-xs text-quiet mb-4">Neighbours can contact you by phone/WhatsApp. We are not party to the deal.</p>
            <form onSubmit={createPost} className="space-y-3">
              <Field label="Title">
                <input
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="e.g. Gas cooker, 2 burner"
                  className={inputCls}
                  required
                />
              </Field>
              <Field label="Description">
                <textarea
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="What condition is it in? Any details buyers should know?"
                  rows={3}
                  className={inputCls}
                />
              </Field>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Price (KSh)">
                  <input
                    type="number"
                    value={form.price}
                    onChange={(e) => setForm({ ...form, price: e.target.value })}
                    placeholder="e.g. 2500"
                    className={inputCls}
                    required
                  />
                </Field>
                <Field label="Category">
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className={inputCls}
                  >
                    <option value="Other">Other</option>
                    <option value="Electronics">Electronics</option>
                    <option value="Furniture">Furniture</option>
                    <option value="Clothes">Clothes</option>
                    <option value="Books">Books</option>
                    <option value="Home &amp; Kitchen">Home &amp; Kitchen</option>
                    <option value="Services">Services</option>
                  </select>
                </Field>
              </div>
              <Field label="Condition">
                <select
                  value={form.condition}
                  onChange={(e) => setForm({ ...form, condition: e.target.value })}
                  className={inputCls}
                >
                  <option value="Used">Used</option>
                  <option value="Like new">Like new</option>
                  <option value="New">New</option>
                </select>
              </Field>
              <Field label="Image URL (optional)">
                <input
                  value={form.image}
                  onChange={(e) => setForm({ ...form, image: e.target.value })}
                  placeholder="https://example.com/photo.jpg"
                  className={inputCls}
                />
              </Field>
              <div className="flex items-center gap-2">
                <input
                  id="negotiable"
                  type="checkbox"
                  checked={form.isNegotiable}
                  onChange={(e) => setForm({ ...form, isNegotiable: e.target.checked })}
                  className="h-4 w-4"
                />
                <label htmlFor="negotiable" className="text-sm font-semibold">
                  Price negotiable
                </label>
              </div>
              <Field label="Contact phone">
                <input
                  value={form.sellerPhone}
                  onChange={(e) => setForm({ ...form, sellerPhone: e.target.value })}
                  placeholder="0722 123 456"
                  className={inputCls}
                  required
                />
              </Field>
              <Field label="Your name">
                <input
                  value={form.sellerName}
                  onChange={(e) => setForm({ ...form, sellerName: e.target.value })}
                  placeholder="Achieng Omondi"
                  className={inputCls}
                  required
                />
              </Field>
              <Button type="submit" size="lg" full disabled={submitting}>
                {submitting ? (
                  <span className="flex items-center gap-2">
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-transparent border-t-current" />
                    Listing…
                  </span>
                ) : (
                  "List item"
                )}
              </Button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
