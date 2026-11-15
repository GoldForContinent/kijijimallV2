"use client";

import { useState, useEffect, useMemo } from "react";
import { LayoutDashboard, ClipboardList, Bike, Receipt, BadgeCheck, Stethoscope, Layers, Flame, Boxes, Palette, Home, Search, Check, X, AlertTriangle, Clock, Phone, MessageCircle, Eye, RefreshCw, ShieldCheck, TrendingUp, MapPin, Plus, Trash2, Star, ChevronRight, ChevronDown, DollarSign, Inbox, Store as StoreIcon, CheckCircle2, XCircle, AlertCircle, CreditCard, Building, ChefHat, RotateCcw, CalendarCheck, Timer, Download, FileText, Users, HandCoins } from "lucide-react";
import { cn, ksh, timeAgo } from "@/lib/utils";
import { Button, Card, Chip, EmptyState, Field, Notice, Skeleton, SkeletonCircle, SkeletonText, inputCls } from "@/components/ui";
import type { AData, AStore, AHousing, AViewingRequest, AKitchenOrder, AOrder, AConsultation, AListing, ARider } from "./adminTypes";
import { Tile, PanelHead, Input, ColorInput, IconBtn } from "./adminShared";

const PLAN_LABELS: Record<string, { label: string; hint: string }> = {
  markup: { label: "Markup (spread)", hint: "Customer pays base + fee. Good for groceries / minimarts." },
  commission: { label: "Commission %", hint: "Customer pays vendor's price, you take % from payout. Good for electronics." },
  subscription: { label: "Subscription + commission", hint: "Flat monthly fee + small commission. Good for clothing boutiques." },
  lead_fee: { label: "Lead / booking fee", hint: "Fee per confirmed booking. Good for services (fundi, salon)." },
  free: { label: "Free", hint: "No fee — e.g. pharmacy or listing-only sellers." },
};

export function MonetizationTab({ data, act }: { data: AData; act: (a: string, p?: Record<string, unknown>) => Promise<boolean> }) {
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
        sub="Negotiate the deal, then flip the toggle here. Switching the plan only affects new orders â€” existing orders keep the fee frozen at checkout."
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
              {active.typeName} Â· {active.flowType} Â· Owner: {active.ownerName || "â€”"} {active.ownerPhone ? `Â· ${active.ownerPhone}` : ""}
            </p>
          </div>
          <span className="rounded-full bg-mist px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-quiet">
            {active.flowType}
          </span>
        </div>

        <div className="mt-5">
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-quiet">Plan</p>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {(Object.entries(PLAN_LABELS) as [string, { label: string; hint: string }][]).map(([key, meta]) => (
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
                      {m?.plan === "subscription" && ` + KSh ${m.subscriptionKes}/mo Â· ${m.subscriptionItemLimit} items`}
                      {m?.plan === "lead_fee" && `KSh ${m.bookingFeeKes} / booking`}
                      {m?.plan === "free" && "â€”"}
                    </td>
                    <td className="py-3 text-quiet">{m?.planActiveUntil ? new Date(m.planActiveUntil).toLocaleDateString() : "â€”"}</td>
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
    return `Unga at base 170 â†’ fee KSh ${fee}, customer pays ${170 + fee}`;
  }
  if (plan === "commission" || plan === "subscription") {
    return `TV at KSh 30,000 â†’ you take KSh ${Math.round(30000 * (f.commissionPercent / 100))} (${f.commissionPercent}%)`;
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



