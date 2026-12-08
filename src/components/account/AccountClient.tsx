"use client";

import { useState } from "react";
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
import { OrdersPanel } from "./panels/OrdersPanel";
import { FavouritesPanel } from "./panels/FavouritesPanel";
import { SettingsPanel } from "./panels/SettingsPanel";
import { AddressesPanel } from "./panels/AddressesPanel";
import { NotificationsPanel } from "./panels/NotificationsPanel";
import { ProfilePanel } from "./panels/ProfilePanel";
import { SecurityPanel } from "./panels/SecurityPanel";
import { MyPosts } from "./panels/MyPosts";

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
  initialTab = "profile",
  mfaRequired = false,
}: {
  user: ProfileUser;
  adminView?: "admin" | "customer" | "rider";
  initialTab?: Tab;
  mfaRequired?: boolean;
}) {
  const [tab, setTab] = useState<Tab>(initialTab);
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
     on Orders), the visible tab falls back to Profile. */
  const activeTab: Tab = navItems.some((t) => t.key === tab) ? tab : "profile";

  const closeDrawer = () => setDrawerOpen(false);

  const onSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await fetch("/api/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "logout" }) });
    } catch {
      /* still show success � the cookie may already be expired */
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
                <p className="font-display mt-4 text-lg font-extrabold">Signing you out�</p>
              </>
            )}
          </div>
        </div>
      )}
      {/* top bar */}
      <div className="relative mb-6 overflow-hidden rounded-(--radius-xl) bg-ink px-4 py-5 text-white md:px-6">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(80% 140% at 0% 0%, color-mix(in srgb, var(--km-accent) 28%, transparent), transparent 58%), radial-gradient(70% 120% at 100% 100%, color-mix(in srgb, var(--km-primary) 24%, transparent), transparent 55%)",
          }}
        />
        <div aria-hidden className="hero-grain pointer-events-none absolute inset-0" />
        <div className="relative flex items-center gap-3">
          <button
            onClick={() => setDrawerOpen((o) => !o)}
            className="tap flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/10 text-white ring-1 ring-inset ring-white/15 backdrop-blur-sm transition hover:bg-white/20"
            aria-label="Open account menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/12 text-sm font-extrabold text-white ring-1 ring-inset ring-white/20">
            {user.name.trim().charAt(0).toUpperCase() || <User2 className="h-5 w-5" />}
          </span>
          <div className="min-w-0">
            <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-white/55">
              {roleLabel(user.role)}
            </p>
            <h1 className="font-display truncate text-lg font-extrabold tracking-tight">{user.name}</h1>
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
                  className={`tap flex w-full items-center gap-3 rounded-(--radius-md) px-3 py-2.5 text-sm font-bold transition ${activeTab === t.key ? "text-white" : "text-quiet hover:bg-surface"}`}
                  style={activeTab === t.key ? { background: "var(--km-primary)" } : undefined}
                >
                  {t.icon} {t.label}
                </button>
              ))}
              {(user.role === "vendor" || user.role === "landlord") && (
                <Link
                  href={user.role === "vendor" ? "/vendor" : "/landlord"}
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
                {signingOut ? "Signing out�" : "Sign out"}
              </button>
            </nav>
          </aside>
        </>
      )}

      {/* content */}
      <div>
        {activeTab === "profile" && <ProfilePanel user={user} />}
        {activeTab === "addresses" && <AddressesPanel />}
        {activeTab === "orders" && <OrdersPanel phone={user.phone} />}
        {activeTab === "favourites" && <FavouritesPanel />}
        {activeTab === "notifications" && <NotificationsPanel />}
        {activeTab === "reviews" && (
          <Card className="p-6">
            <h2 className="font-display text-lg font-extrabold">My reviews</h2>
            <p className="mt-2 text-sm text-quiet">View and manage your past reviews, and leave reviews for recent orders.</p>
            <Link href="/account/reviews" className="mt-4 inline-flex items-center gap-2 text-sm font-bold" style={{ color: "var(--km-primary)" }}>
              Open reviews <ChevronRight className="h-4 w-4" />
            </Link>
          </Card>
        )}
        {activeTab === "posts" && <MyPosts userId={user.id} phone={user.phone} name={user.name} />}
        {activeTab === "security" && <SecurityPanel user={user} mfaRequired={mfaRequired} />}
        {activeTab === "settings" && <SettingsPanel user={user} />}
      </div>
    </div>
  );
}

