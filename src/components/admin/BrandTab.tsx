"use client";

import { useState, useEffect, useMemo } from "react";
import { LayoutDashboard, ClipboardList, Bike, Receipt, BadgeCheck, Stethoscope, Layers, Flame, Boxes, Palette, Home, Search, Check, X, AlertTriangle, Clock, Phone, MessageCircle, Eye, RefreshCw, ShieldCheck, TrendingUp, MapPin, Plus, Trash2, Star, ChevronRight, ChevronDown, DollarSign, Inbox, Store as StoreIcon, CheckCircle2, XCircle, AlertCircle, CreditCard, Building, ChefHat, RotateCcw, CalendarCheck, Timer, Download, FileText, Users, HandCoins } from "lucide-react";
import { cn, ksh, timeAgo } from "@/lib/utils";
import { Button, Card, Chip, EmptyState, Field, Notice, Skeleton, SkeletonCircle, SkeletonText, inputCls } from "@/components/ui";
import type { AData, AStore, AHousing, AViewingRequest, AKitchenOrder, AOrder, AConsultation, AListing, ARider } from "./adminTypes";
import { Tile, PanelHead, Input, ColorInput, IconBtn } from "./adminShared";


export function BrandTab({ data, act }: { data: AData; act: (a: string, p?: Record<string, unknown>) => Promise<boolean> }) {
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
        <div className="rounded-(--radius-md) border border-edge bg-surface2 p-3">
          <label className="flex items-start gap-2.5 text-sm font-bold">
            <input
              type="checkbox"
              checked={f.payOnDeliveryEnabled}
              onChange={(e) => setF({ ...f, payOnDeliveryEnabled: e.target.checked })}
              className="mt-0.5 h-4 w-4"
            />
            <span>
              Allow pay on delivery
              <span className="mt-0.5 block text-[11px] font-normal text-quiet">
                Off by default. Customers must pay the vendor and enter a payment code before the store accepts an order.
              </span>
            </span>
          </label>
        </div>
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



