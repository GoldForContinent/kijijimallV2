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

export function AddressesPanel() {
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
        if (!cancelled) setError("Network problem â€” check your connection.");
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
      setError("Network problem â€” check your connection and try again.");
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
      setError("Network problem â€” check your connection and try again.");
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
      setError("Network problem â€” check your connection and try again.");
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
          <p className="mt-1 text-xs text-quiet">Add the places you get deliveries to â€” Home, Work, Mama's, and checkout gets faster.</p>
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
                <p className="mt-0.5 truncate text-sm text-quiet">{a.street}{a.zoneName ? ` Â· ${a.zoneName}` : ""}</p>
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
                  placeholder="Gate colour, landmark, call on arrivalâ€¦"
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
                    <Loader2 className="anim-spin h-4 w-4" /> Savingâ€¦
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


