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
import { MenuItem } from "./header/MenuItem";
import { ViewSwitcher } from "./header/ViewSwitcher";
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
      /* still show success �?" the cookie may already be expired */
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
                <p className="font-display mt-4 text-lg font-extrabold">Signing you out</p>
              </>
            )}
          </div>
        </div>
      )}
    </>
  )
}