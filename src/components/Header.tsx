"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  MapPin,
  ChevronDown,
  Search,
  ShoppingCart,
  User2,
  Home,
  Flame,
  ClipboardList,
  LogOut,
  Loader2,
  Check,
  Store,
  Bike,
  ShieldCheck,
  ArrowRight,
  Heart,
  ExternalLink,
  Building,
  ChevronRight,
  Package,
  Settings,
} from "lucide-react";
import { Logo } from "./Logo";
import { useCart } from "./cart/CartContext";
import { useWishlist } from "./wishlist/WishlistContext";
import { ThemeToggle } from "./ThemeToggle";
import { cn } from "@/lib/utils";
import type { NavItem } from "@/lib/settings";

interface ZoneOpt {
  id: number;
  name: string;
  slug: string;
}

interface HeaderProps {
  siteName: string;
  nav: NavItem[];
  zones: ZoneOpt[];
  user: { id: number; name: string; role: string } | null;
  /** Only set for admins: which experience they are currently viewing. */
  adminView?: "admin" | "customer" | "rider";
}

function useZone(zones: ZoneOpt[]) {
  const [zone, setZone] = useState<{ name: string; slug: string }>(() => {
    try {
      const raw = localStorage.getItem("km_zone");
      if (raw) {
        const z = JSON.parse(raw);
        if (z?.slug) return z;
      }
    } catch {
      /* ignore */
    }
    return { name: "Rafiki", slug: "rafiki" };
  });
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  const pick = (z: ZoneOpt) => {
    setZone({ name: z.name, slug: z.slug });
    try {
      localStorage.setItem("km_zone", JSON.stringify(z));
    } catch {
      /* ignore */
    }
    setOpen(false);
  };

  return { zone, open, setOpen, pick, ref };
}

export function Header({ nav, zones, user, adminView }: HeaderProps) {
  const { count, setOpen } = useCart();
  const { count: wishCount } = useWishlist();
  const [mounted, setMounted] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { setMounted(true); }, []); // prevents wishlist badge hydration mismatch
  const router = useRouter();
  const pathname = usePathname();
  const [q, setQ] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const { zone, open: zoneOpen, setOpen: setZoneOpen, pick, ref: zoneRef } = useZone(zones);

  const isAdminUser = user?.role === "admin";
  /* An admin can switch between admin, customer and rider experiences. Everyone
     else sees their real role. */
  const viewMode = isAdminUser ? (adminView ?? "admin") : user?.role === "rider" ? "rider" : "customer";
  const isStaffChrome = isAdminUser ? viewMode !== "customer" : user?.role === "rider";
  const homeHref = isAdminUser
    ? viewMode === "rider"
      ? "/rider"
      : viewMode === "customer"
        ? "/"
        : "/admin"
    : user?.role === "rider"
      ? "/rider"
      : "/";

  const setView = (next: "admin" | "customer" | "rider") => {
    document.cookie = `km_view=${next}; path=/; max-age=${60 * 60 * 24 * 30}; samesite=lax`;
    setMenuOpen(false);
    if (next === "rider") router.push("/rider");
    else if (next === "admin") router.push("/admin");
    else router.push("/");
    router.refresh();
  };

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  const fixHref = (href: string) => {
    if (href.startsWith("#")) {
      if (pathname === "/") return href;
      return "/" + href;
    }
    return href;
  };

  const submitSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const term = q.trim();
    if (!term) return;
    router.push(`/search?q=${encodeURIComponent(term)}`);
  };

  const [loggingOut, setLoggingOut] = useState(false);
  const [loggedOut, setLoggedOut] = useState(false);

  // Header lives on every page (it's in the root layout) — clear the overlay
  // whenever the route changes, otherwise it stays stuck with no refresh target.
  useEffect(() => {
    setLoggingOut(false);
    setLoggedOut(false);
  }, [pathname]);

  const logout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    setMenuOpen(false);
    try {
      await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "logout" }),
      });
    } catch {
      /* still show success — the cookie may already be expired */
    }
    setLoggedOut(true);
    window.setTimeout(() => {
      if (pathname !== "/") {
        router.push("/");
      }
      router.refresh();
      // belt-and-braces: clear even if we're already on "/" (push is a no-op then)
      window.setTimeout(() => {
        setLoggingOut(false);
        setLoggedOut(false);
      }, 400);
    }, 900);
  };

  return (
    <>
      {(loggingOut || loggedOut) && (
        <div className="fixed inset-0 z-[90] flex flex-col items-center justify-center bg-ink/55 backdrop-blur-sm">
          <div className="anim-pop flex flex-col items-center rounded-(--radius-xl) bg-surface px-8 py-8 shadow-2xl">
            {loggedOut ? (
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
    <header className="sticky top-0 z-50 border-b border-edge bg-surface2/80 backdrop-blur-xl">
      <div className="mx-auto max-w-6xl px-3 sm:px-4">
        {/* top row */}
        <div className="flex h-14 items-center gap-1.5 md:h-16 md:gap-2.5">
          <Link href={homeHref} aria-label="KijijiMall home" className="tap shrink-0">
            <Logo />
          </Link>
          {isStaffChrome && (
            <span className="hidden items-center gap-1 rounded-full border border-edge bg-surface px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-quiet sm:inline-flex">
              {viewMode === "rider" ? <Bike className="h-3 w-3" /> : <ShieldCheck className="h-3 w-3" />}
              {viewMode === "rider" ? "Rider" : "Admin"}
            </span>
          )}
          {isAdminUser && <ViewSwitcher view={viewMode} onChange={setView} />}

          {/* zone selector */}
          {!isStaffChrome && (
          <div className="relative" ref={zoneRef}>
            <button
              onClick={() => setZoneOpen(!zoneOpen)}
              className={cn(
                "tap flex h-9 items-center gap-1 rounded-full border border-edge bg-surface px-2.5 text-xs font-semibold transition md:h-11 md:gap-1.5 md:px-3.5 md:text-sm",
                "hover:border-(--km-primary)/40",
                zoneOpen && "border-(--km-primary)/50"
              )}
              aria-label={`Change zone, currently ${zone.name}`}
            >
              <MapPin className="h-4 w-4" style={{ color: "var(--km-primary)" }} />
              <span className="hidden max-w-24 truncate sm:inline">{zone.name}</span>
              <ChevronDown className="hidden h-3.5 w-3.5 text-quiet transition sm:block data-[open=true]:rotate-180" />
            </button>
            {zoneOpen && (
              <div className="anim-pop absolute left-0 top-13 z-50 w-60 overflow-hidden rounded-(--radius-lg) border border-edge bg-surface p-2 shadow-xl">
                <p className="px-3 pb-1 pt-2 text-[11px] font-bold uppercase tracking-wider text-quiet">
                  Shop in your zone
                </p>
                {zones.map((z) => {
                  const active = z.slug === zone.slug;
                  return (
                    <button
                      key={z.id}
                      onClick={() => pick(z)}
                      className={cn(
                        "tap flex w-full items-center justify-between rounded-(--radius-sm) px-3 py-2.5 text-sm font-semibold transition",
                        active ? "tint" : "hover:bg-mist/60"
                      )}
                    >
                      {z.name}
                      {active && <Check className="h-4 w-4" />}
                    </button>
                  );
                })}
                <p className="border-t border-edge px-3 pb-2 pt-2.5 text-[11px] text-faint">
                  More zones launching soon.
                </p>
              </div>
            )}
          </div>
          )}

          {/* desktop search */}
          {isStaffChrome ? (
            <div className="ml-auto hidden flex-1 md:block" />
          ) : (
            <form onSubmit={submitSearch} className="ml-auto hidden max-w-xs flex-1 md:block lg:max-w-sm">
              <div className="group relative">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-faint transition group-focus-within:text-(--km-primary)" />
                <input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Search stores, food, items..."
                  className="w-full rounded-full border border-edge bg-surface py-2.5 pl-10 pr-4 text-sm outline-none transition placeholder:text-faint focus:border-(--km-primary)/50 focus:shadow-(--shadow-sm)"
                  aria-label="Search"
                />
              </div>
            </form>
          )}

          <div className={cn("flex items-center gap-1.5", isStaffChrome ? "ml-auto" : "ml-auto md:ml-0")}>
            <ThemeToggle />

            {!isStaffChrome && (
              <>
                {/* wishlist */}
                <Link
                  href="/wishlist"
                  aria-label={`Wishlist, ${mounted ? wishCount : 0} saved`}
                  className="tap relative flex h-9 w-9 items-center justify-center rounded-full border border-edge bg-surface text-body/70 transition hover:border-(--km-accent)/50 hover:text-(--km-accent) md:h-11 md:w-11"
                >
                  <Heart className="h-[18px] w-[18px]" />
                  {mounted && wishCount > 0 && (
                    <span
                      key={wishCount}
                      className="anim-pop absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[11px] font-extrabold text-white ring-2 ring-surface2"
                      style={{ background: "var(--km-accent)" }}
                    >
                      {wishCount}
                    </span>
                  )}
                </Link>

                {/* cart */}
                <button
                  onClick={() => setOpen(true)}
                  className="tap relative flex h-9 w-9 items-center justify-center rounded-full text-white shadow-md transition hover:brightness-110 md:h-11 md:w-11"
                  style={{ background: "var(--km-primary)" }}
                  aria-label={`Open cart, ${mounted ? count : 0} items`}
                >
                  <ShoppingCart className="h-[18px] w-[18px]" />
                  {mounted && count > 0 && (
                    <span
                      key={count}
                      className="anim-pop absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1 text-[11px] font-extrabold text-white ring-2 ring-surface2"
                      style={{ background: "var(--km-accent)" }}
                    >
                      {count}
                    </span>
                  )}
                </button>
              </>
            )}

            {/* account — three-dot menu */}
            <div className="relative hidden sm:block" ref={menuRef}>
              <button
                onClick={() => setMenuOpen(!menuOpen)}
                className={cn(
                  "tap flex h-11 w-11 items-center justify-center rounded-full border bg-surface transition hover:border-(--km-primary)/40",
                  menuOpen ? "border-(--km-primary)/50" : "border-edge"
                )}
                aria-label="Account menu"
              >
                <span className="relative h-4 w-3">
                  <span className="block h-0.5 w-full bg-body transition group-hover:bg-(--km-primary)" />
                  <span className="block h-0.5 w-full bg-body mt-1 transition group-hover:bg-(--km-primary)" />
                  <span className="block h-0.5 w-full bg-body mt-1 transition group-hover:bg-(--km-primary)" />
                </span>
              </button>
              {menuOpen && (
                <div className="anim-pop absolute right-0 top-13 z-50 w-64 overflow-hidden rounded-(--radius-lg) border border-edge bg-surface p-2 shadow-xl">
                  {user ? (
                    <>
                      <div className="mb-3 flex items-center gap-3 rounded-(--radius-sm) bg-mist/50 px-3 py-2.5 border-b border-edge pb-2">
                        <span
                          className="flex h-9 w-9 items-center justify-center rounded-full text-sm font-extrabold text-white"
                          style={{ background: "var(--km-primary)" }}
                        >
                          {user.name.charAt(0)}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold">{user.name}</p>
                          <p className="text-[11px] font-bold uppercase tracking-wider text-quiet">
                            {isAdminUser
                              ? `Super admin · ${viewMode === "customer" ? "customer view" : viewMode === "rider" ? "rider view" : "admin view"}`
                              : user.role === "vendor"
                                ? "Vendor"
                                : user.role === "rider"
                                  ? "Rider"
                                  : user.role === "landlord"
                                    ? "Landlord"
                                    : "Customer"}
                          </p>
                        </div>
                      </div>

                      {/* In admin view keep it clean; in customer/rider view show the
                          same things a person in that view would need. */}
                      {(!isAdminUser || viewMode === "customer") && (
                        <>
                          <Link
                            href="/account?tab=profile"
                            onClick={() => setMenuOpen(false)}
                            className="tap flex w-full items-center gap-3 rounded-(--radius-md) px-3 py-3 text-sm font-semibold transition hover:bg-surface"
                          >
                            <User2 className="h-4 w-4" /> Profile
                            <ChevronRight className="ml-auto h-3.5 w-3.5 text-faint" />
                          </Link>
                          <Link
                            href="/account?tab=orders"
                            onClick={() => setMenuOpen(false)}
                            className="tap flex w-full items-center gap-3 rounded-(--radius-md) px-3 py-3 text-sm font-semibold transition hover:bg-surface"
                          >
                            <Package className="h-4 w-4" /> Orders
                            <ChevronRight className="ml-auto h-3.5 w-3.5 text-faint" />
                          </Link>
                          <Link
                            href="/account?tab=favourites"
                            onClick={() => setMenuOpen(false)}
                            className="tap flex w-full items-center gap-3 rounded-(--radius-md) px-3 py-3 text-sm font-semibold transition hover:bg-surface"
                          >
                            <Heart className="h-4 w-4" /> Favourites
                            <ChevronRight className="ml-auto h-3.5 w-3.5 text-faint" />
                          </Link>
                          <Link
                            href="/account?tab=settings"
                            onClick={() => setMenuOpen(false)}
                            className="tap flex w-full items-center gap-3 rounded-(--radius-md) px-3 py-3 text-sm font-semibold transition hover:bg-surface"
                          >
                            <Settings className="h-4 w-4" /> Settings
                            <ChevronRight className="ml-auto h-3.5 w-3.5 text-faint" />
                          </Link>
                        </>
                      )}

                      {isAdminUser && viewMode === "admin" && (
                        <>
                          <Link
                            href="/account?tab=profile"
                            onClick={() => setMenuOpen(false)}
                            className="tap flex w-full items-center gap-3 rounded-(--radius-md) px-3 py-3 text-sm font-semibold transition hover:bg-surface"
                          >
                            <User2 className="h-4 w-4" /> Profile
                            <ChevronRight className="ml-auto h-3.5 w-3.5 text-faint" />
                          </Link>
                          <Link
                            href="/account?tab=settings"
                            onClick={() => setMenuOpen(false)}
                            className="tap flex w-full items-center gap-3 rounded-(--radius-md) px-3 py-3 text-sm font-semibold transition hover:bg-surface"
                          >
                            <Settings className="h-4 w-4" /> Settings
                            <ChevronRight className="ml-auto h-3.5 w-3.5 text-faint" />
                          </Link>
                          <Link
                            href="/admin"
                            onClick={() => setMenuOpen(false)}
                            className="tap flex w-full items-center gap-3 rounded-(--radius-md) px-3 py-3 text-sm font-semibold transition hover:bg-surface"
                          >
                            <ShieldCheck className="h-4 w-4" /> Admin Control Centre
                            <ChevronRight className="ml-auto h-3.5 w-3.5 text-faint" />
                          </Link>
                        </>
                      )}

                      {isAdminUser && viewMode === "rider" && (
                        <>
                          <Link
                            href="/account?tab=profile"
                            onClick={() => setMenuOpen(false)}
                            className="tap flex w-full items-center gap-3 rounded-(--radius-md) px-3 py-3 text-sm font-semibold transition hover:bg-surface"
                          >
                            <User2 className="h-4 w-4" /> Profile
                            <ChevronRight className="ml-auto h-3.5 w-3.5 text-faint" />
                          </Link>
                          <Link
                            href="/account?tab=settings"
                            onClick={() => setMenuOpen(false)}
                            className="tap flex w-full items-center gap-3 rounded-(--radius-md) px-3 py-3 text-sm font-semibold transition hover:bg-surface"
                          >
                            <Settings className="h-4 w-4" /> Settings
                            <ChevronRight className="ml-auto h-3.5 w-3.5 text-faint" />
                          </Link>
                          <Link
                            href="/rider"
                            onClick={() => setMenuOpen(false)}
                            className="tap flex w-full items-center gap-3 rounded-(--radius-md) px-3 py-3 text-sm font-semibold transition hover:bg-surface"
                          >
                            <Bike className="h-4 w-4" /> Rider Dashboard
                            <ChevronRight className="ml-auto h-3.5 w-3.5 text-faint" />
                          </Link>
                        </>
                      )}

                      {!isAdminUser && user.role === "vendor" && (
                        <Link
                          href="/vendor"
                          onClick={() => setMenuOpen(false)}
                          className="tap flex w-full items-center gap-3 rounded-(--radius-md) px-3 py-3 text-sm font-semibold transition hover:bg-surface"
                        >
                          <Store className="h-4 w-4" /> Vendor Dashboard
                          <ChevronRight className="ml-auto h-3.5 w-3.5 text-faint" />
                        </Link>
                      )}
                      {!isAdminUser && user.role === "landlord" && (
                        <Link
                          href="/housing"
                          onClick={() => setMenuOpen(false)}
                          className="tap flex w-full items-center gap-3 rounded-(--radius-md) px-3 py-3 text-sm font-semibold transition hover:bg-surface"
                        >
                          <Building className="h-4 w-4" /> My Properties
                          <ChevronRight className="ml-auto h-3.5 w-3.5 text-faint" />
                        </Link>
                      )}
                      {!isAdminUser && user.role === "rider" && (
                        <Link
                          href="/rider"
                          onClick={() => setMenuOpen(false)}
                          className="tap flex w-full items-center gap-3 rounded-(--radius-md) px-3 py-3 text-sm font-semibold transition hover:bg-surface"
                        >
                          <Bike className="h-4 w-4" /> Rider Dashboard
                          <ChevronRight className="ml-auto h-3.5 w-3.5 text-faint" />
                        </Link>
                      )}
                      <button
                        onClick={logout}
                        className="tap mt-2 flex w-full items-center gap-2.5 rounded-(--radius-md) px-3 py-3 text-sm font-semibold text-destructive transition hover:bg-rose-50 dark:hover:bg-rose-500/10"
                      >
                        <LogOut className="h-4 w-4" /> Sign out
                      </button>
                    </>
                  ) : (
                    <>
                      <MenuItem
                        href="/login"
                        onGo={() => setMenuOpen(false)}
                        icon={<User2 className="h-4 w-4" />}
                        label="Log in / demo accounts"
                      />
                      <MenuItem
                        href="/wishlist"
                        onGo={() => setMenuOpen(false)}
                        icon={<Heart className="h-4 w-4" />}
                        label={wishCount > 0 ? `My wishlist (${wishCount})` : "My wishlist"}
                      />
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* mobile search */}
        <form onSubmit={submitSearch} className="pb-3 md:hidden">
          <div className="group relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-faint transition group-focus-within:text-(--km-primary)" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search stores, food, items…"
              className="w-full rounded-full border border-edge bg-surface py-2.5 pl-10 pr-4 text-sm outline-none transition placeholder:text-faint focus:border-(--km-primary)/50"
              aria-label="Search"
            />
          </div>
        </form>

        {/* desktop nav */}
        <nav className="no-scrollbar -mb-px hidden items-center gap-0.5 overflow-x-auto md:flex">
          {nav.map((n) => {
            const active = n.href.startsWith("/") && pathname === n.href;
            return (
              <Link
                key={n.label}
                href={fixHref(n.href)}
                className={cn(
                  "tap relative whitespace-nowrap rounded-full px-4 py-2.5 text-sm font-semibold transition",
                  active ? "text-body" : "text-body/60 hover:text-body"
                )}
              >
                {n.label}
                {active && (
                  <span
                    className="absolute inset-x-4 -bottom-px h-0.5 rounded-full"
                    style={{ background: "var(--km-primary)" }}
                  />
                )}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
    </>
  );
}

function MenuItem({
  href,
  onGo,
  icon,
  label,
}: {
  href: string;
  onGo: () => void;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <Link
      href={href}
      onClick={onGo}
      className="tap flex items-center gap-2.5 rounded-(--radius-sm) px-3 py-2.5 text-sm font-semibold transition hover:bg-mist/60"
    >
      <span className="text-quiet">{icon}</span>
      {label}
      <ArrowRight className="ml-auto h-3.5 w-3.5 text-faint" />
    </Link>
  );
}

/** Lets an admin flip between admin, customer and rider experiences. */
function ViewSwitcher({
  view,
  onChange,
}: {
  view: "admin" | "customer" | "rider";
  onChange: (v: "admin" | "customer" | "rider") => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  const label = view === "customer" ? "Customer view" : view === "rider" ? "Rider view" : "Admin view";
  const Icon = view === "customer" ? User2 : view === "rider" ? Bike : ShieldCheck;

  const options: { key: "admin" | "customer" | "rider"; label: string; sub: string; icon: React.ReactNode }[] = [
    { key: "admin", label: "Admin view", sub: "Operations & controls", icon: <ShieldCheck className="h-4 w-4" /> },
    { key: "customer", label: "Customer view", sub: "Browse, cart & checkout", icon: <User2 className="h-4 w-4" /> },
    { key: "rider", label: "Rider view", sub: "Deliveries & fleet", icon: <Bike className="h-4 w-4" /> },
  ];

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        className={cn(
          "tap flex h-9 items-center gap-1.5 rounded-full border bg-surface px-2.5 text-[11px] font-extrabold uppercase tracking-wider transition md:h-10 md:px-3",
          open ? "border-(--km-primary)/50" : "border-edge hover:border-(--km-primary)/40"
        )}
        aria-label={`Switch view, currently ${label}`}
      >
        <Icon className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">{label}</span>
        <span className="sm:hidden">View</span>
        <ChevronDown className={cn("h-3.5 w-3.5 text-quiet transition", open && "rotate-180")} />
      </button>
      {open && (
        <div className="anim-pop absolute left-0 top-12 z-50 w-60 overflow-hidden rounded-(--radius-lg) border border-edge bg-surface p-2 shadow-xl">
          <p className="px-3 pb-1 pt-2 text-[11px] font-bold uppercase tracking-wider text-quiet">View as</p>
          {options.map((o) => {
            const active = o.key === view;
            return (
              <button
                key={o.key}
                onClick={() => {
                  setOpen(false);
                  if (o.key !== view) onChange(o.key);
                }}
                className={cn(
                  "tap flex w-full items-center gap-3 rounded-(--radius-sm) px-3 py-2.5 text-left transition",
                  active ? "tint" : "hover:bg-mist/60"
                )}
              >
                <span className="text-quiet">{o.icon}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold">{o.label}</span>
                  <span className="block text-[11px] text-faint">{o.sub}</span>
                </span>
                {active && <Check className="h-4 w-4 shrink-0" />}
              </button>
            );
          })}
          <p className="border-t border-edge px-3 pb-2 pt-2.5 text-[11px] text-faint">
            Switch to customer view to test browsing and checkout.
          </p>
        </div>
      )}
    </div>
  );
}

export function BottomNav({ user }: { user: { id: number; name: string; role: string } | null; adminView?: "admin" | "customer" | "rider" }) {
  const { count, setOpen } = useCart();
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);
  const pathname = usePathname();
  const router = useRouter();

  const items = [
    { label: "Home", href: "/", icon: <Home className="h-5 w-5" />, active: pathname === "/" },
    { label: "Deals", href: "/#deals", icon: <Flame className="h-5 w-5" />, active: false },
    { label: "Cart", cart: true, icon: <ShoppingCart className="h-5 w-5" />, active: false },
    {
      label: "Orders",
      href: "/orders",
      icon: <ClipboardList className="h-5 w-5" />,
      active: pathname.startsWith("/order"),
    },
    { label: "Account", href: user ? "/account" : "/login", icon: <User2 className="h-5 w-5" />, active: false },
  ];

  return (
    <nav className="fixed inset-x-0 bottom-0 z-50 border-t border-edge bg-surface2/95 backdrop-blur-xl md:hidden">
      <div className="mx-auto flex max-w-md items-stretch justify-around px-2 pt-1.5 pb-[max(env(safe-area-inset-bottom),0.375rem)]">
        {items.map((it) =>
          "cart" in it && it.cart ? (
            <button
              key={it.label}
              onClick={() => setOpen(true)}
              className="tap relative flex flex-1 flex-col items-center gap-0.5 py-2 text-xs font-semibold text-body/60"
              aria-label={`Open cart, ${mounted ? count : 0} items`}
            >
              <span className="relative">
                <ShoppingCart className="h-5 w-5" style={{ color: "var(--km-accent)" }} />
                {mounted && count > 0 && (
                  <span
                    className="absolute -right-2 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full px-0.5 text-[9px] font-extrabold text-white"
                    style={{ background: "var(--km-accent)" }}
                  >
                    {count}
                  </span>
                )}
              </span>
              {it.label}
            </button>
          ) : (
            <button
              key={it.label}
              onClick={() => router.push(it.href!)}
              className={cn(
                "tap flex flex-1 flex-col items-center gap-0.5 py-2 text-xs font-semibold transition",
                it.active ? "text-body" : "text-body/55"
              )}
            >
              <span style={it.active ? { color: "var(--km-accent)" } : undefined}>{it.icon}</span>
              {it.label}
            </button>
          )
        )}
      </div>
    </nav>
  );
}
