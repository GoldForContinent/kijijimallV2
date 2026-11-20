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

export function ProfilePanel({ user }: { user: ProfileUser }) {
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
      setError("Network problem â€” check your connection and try again.");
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
            Keep this accurate â€” vendors and riders use it to reach you.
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
                ? "You must be 18 or older to use PataKaribu."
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
                Selectâ€¦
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
                Use <b className="text-body">either</b> your phone number or your email â€” both work with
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
                <Loader2 className="anim-spin h-4 w-4" /> Savingâ€¦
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


