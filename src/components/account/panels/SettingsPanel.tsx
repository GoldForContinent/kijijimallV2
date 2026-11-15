"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { User2, MapPin, Heart, Package, Bell, Settings, LogOut, ChevronRight, Phone, Mail, Star, X, Store, Building, Bike, ShieldCheck, Menu, Plus, Flag, CalendarDays, Check, Loader2, KeyRound, Trash2, Eye, EyeOff, Lock } from "lucide-react";
import { Badge, Button, Card, Field, Notice, inputCls } from "@/components/ui";
import { cn } from "@/lib/utils";
import { formatDob, isAdultDob, isValidEmail, maxDobForAdult, SEX_OPTIONS } from "@/lib/identity";
import { useCart } from "@/components/cart/CartContext";
import { useWishlist } from "@/components/wishlist/WishlistContext";
import type { ProfileUser } from "../accountTypes";


export function SettingsPanel() {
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


