"use client";

import { useState, type FormEvent } from "react";
import { LayoutDashboard, ClipboardList, Bike, Receipt, BadgeCheck, Stethoscope, Layers, Flame, Boxes, Palette, Home, Search, Check, X, AlertTriangle, Clock, Phone, MessageCircle, Eye, RefreshCw, ShieldCheck, TrendingUp, MapPin, Plus, Trash2, Star, ChevronRight, ChevronDown, DollarSign, Inbox, Store as StoreIcon, CheckCircle2, XCircle, AlertCircle, CreditCard, Building, ChefHat, RotateCcw, CalendarCheck, Timer, Download, FileText, Users, HandCoins, Pencil, Power, Save } from "lucide-react";
import { cn, ksh, timeAgo } from "@/lib/utils";
import { Button, Card, Chip, EmptyState, Field, Notice, Skeleton, SkeletonCircle, SkeletonText, inputCls } from "@/components/ui";
import type { AData, AStore, AHousing, AViewingRequest, AKitchenOrder, AOrder, AConsultation, AListing, ARider } from "./adminTypes";
import { Tile, PanelHead, Input, ColorInput, IconBtn } from "./adminShared";
import { BizIcon } from "@/components/BizIcon";
import {
  BUSINESS_TYPE_ICON_KEYS,
  BUSINESS_TYPE_ICONS,
  suggestBusinessTypeIcon,
} from "@/lib/business-type-icons";
import { GROUPS } from "@/lib/catalogue";


interface TypeFormState {
  id: number | null;
  name: string;
  slug: string;
  icon: string;
  group: string;
  flowType: string;
  blurb: string;
  sortOrder: string;
  starterCategories: string;
  isActive: boolean;
}

const EMPTY_TYPE_FORM: TypeFormState = {
  id: null,
  name: "",
  slug: "",
  icon: "",
  group: "shop",
  flowType: "shop",
  blurb: "",
  sortOrder: "10",
  starterCategories: "",
  isActive: true,
};

const FLOW_OPTIONS = [
  { value: "shop", label: "Shop — catalogue, cart and delivery" },
  { value: "menu", label: "Menu — food sections and prep time" },
  { value: "reorder", label: "Repeat delivery — refill items" },
  { value: "listing", label: "Listings — post and enquire" },
  { value: "housing", label: "Property — list and viewing requests" },
  { value: "pharmacy", label: "Pharmacy — consults and prescriptions" },
];

export function CatalogTab({ data, act }: { data: AData; act: (a: string, p?: Record<string, unknown>) => Promise<boolean> }) {
  const [zoneName, setZoneName] = useState("");
  const [zoneCountyId, setZoneCountyId] = useState("");
  const [typeForm, setTypeForm] = useState<TypeFormState>(EMPTY_TYPE_FORM);
  const [typeBusy, setTypeBusy] = useState(false);
  const [typeError, setTypeError] = useState<string | null>(null);

  const effectiveCountyId = zoneCountyId || (data.counties[0] ? String(data.counties[0].id) : "");

  const setType = <K extends keyof TypeFormState>(key: K, value: TypeFormState[K]) =>
    setTypeForm((prev) => ({ ...prev, [key]: value }));

  const startTypeEdit = (type: AData["types"][number]) => {
    setTypeForm({
      id: type.id,
      name: type.name,
      slug: type.slug,
      icon: type.icon,
      group: type.group,
      flowType: type.flowType,
      blurb: type.blurb,
      sortOrder: String(type.sortOrder),
      starterCategories: type.starters.join(", "),
      isActive: type.isActive,
    });
    setTypeError(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const saveType = async (event: FormEvent) => {
    event.preventDefault();
    if (typeForm.name.trim().length < 2) {
      setTypeError("Give the business type a name of at least two characters.");
      return;
    }
    setTypeBusy(true);
    setTypeError(null);
    const success = await act(typeForm.id ? "typeUpdate" : "typeAdd", {
      id: typeForm.id ?? undefined,
      name: typeForm.name.trim(),
      slug: typeForm.slug.trim(),
      icon: typeForm.icon,
      group: typeForm.group,
      flowType: typeForm.flowType,
      blurb: typeForm.blurb.trim(),
      sortOrder: Number(typeForm.sortOrder) || 0,
      starterCategories: typeForm.starterCategories
        .split(",")
        .map((category) => category.trim())
        .filter(Boolean),
      isActive: typeForm.isActive,
    });
    setTypeBusy(false);
    if (!success) {
      setTypeError("Could not save that business type. Check the details and try again.");
      return;
    }
    setTypeForm(EMPTY_TYPE_FORM);
  };

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Card className="p-5 md:col-span-2">
        <PanelHead
          title={typeForm.id ? "Edit business type" : "Add a business type"}
          sub="Business types are the single source of truth for signup, the homepage and the Stores filter. Adding one here makes it selectable everywhere. Every type is pinned to one dashboard flow."
        />

        {typeError && <Notice className="mt-3">{typeError}</Notice>}

        <form onSubmit={saveType} className="mt-4 grid gap-3 sm:grid-cols-2">
          <Field label="Business type name">
            <input
              value={typeForm.name}
              onChange={(e) => {
                const name = e.target.value;
                /* Keep suggesting while a brand-new type is being named, but
                   never overwrite an icon the admin picked or an edit's icon. */
                setTypeForm((prev) => {
                  const wasAuto = !prev.icon || prev.icon === suggestBusinessTypeIcon(prev.name);
                  return {
                    ...prev,
                    name,
                    icon: prev.id || !wasAuto ? prev.icon : suggestBusinessTypeIcon(name),
                  };
                });
              }}
              className={inputCls}
              placeholder="e.g. Butchery"
              required
            />
          </Field>
          <Field label="URL name (optional)">
            <input
              value={typeForm.slug}
              onChange={(e) => setType("slug", e.target.value)}
              className={inputCls}
              placeholder="butchery"
            />
          </Field>
          <Field label="Business group">
            <select
              value={typeForm.group}
              onChange={(e) => setType("group", e.target.value)}
              className={inputCls}
            >
              {GROUPS.map((group) => (
                <option key={group.key} value={group.key}>{group.label}</option>
              ))}
            </select>
          </Field>
          <Field label="Dashboard flow">
            <select
              value={typeForm.flowType}
              onChange={(e) => setType("flowType", e.target.value)}
              className={inputCls}
            >
              {FLOW_OPTIONS.map((flow) => (
                <option key={flow.value} value={flow.value}>{flow.label}</option>
              ))}
            </select>
          </Field>
          <Field label="Order">
            <input
              value={typeForm.sortOrder}
              onChange={(e) => setType("sortOrder", e.target.value)}
              inputMode="numeric"
              className={inputCls}
            />
          </Field>
          <Field label="Short blurb">
            <input
              value={typeForm.blurb}
              onChange={(e) => setType("blurb", e.target.value)}
              className={inputCls}
              placeholder="Shown on the signup card"
            />
          </Field>
          <Field label="Starter categories (comma separated)" className="sm:col-span-2">
            <input
              value={typeForm.starterCategories}
              onChange={(e) => setType("starterCategories", e.target.value)}
              className={inputCls}
              placeholder="Beef, Goat, Chicken — or Drinks > Wine, Drinks > Beer"
            />
            <p className="mt-1.5 text-[11px] leading-relaxed text-quiet">
              Write <b>Aisle &gt; Shelf</b> to seed a two-level shop. A plain name stays a top-level aisle.
            </p>
          </Field>
          <Field label="Business type icon" className="sm:col-span-2">
            <div className="mt-1.5 flex flex-col gap-2.5 rounded-(--radius-md) border border-edge bg-surface2 p-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className="flex h-10 w-10 items-center justify-center rounded-[0.9rem]"
                  style={{
                    background: "color-mix(in srgb, var(--km-primary) 13%, var(--km-surface))",
                    color: "color-mix(in srgb, var(--km-primary) 88%, var(--km-body))",
                  }}
                >
                  <BizIcon name={typeForm.icon} className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-quiet">Selected icon</p>
                  <p className="truncate text-xs font-bold">
                    {typeForm.icon || "Pick one below"}
                  </p>
                </div>
              </div>
              <div className="no-scrollbar grid max-h-44 grid-cols-8 gap-1 overflow-y-auto sm:grid-cols-12">
                {BUSINESS_TYPE_ICON_KEYS.map((key) => {
                  const definition = BUSINESS_TYPE_ICONS[key];
                  const Icon = definition.Icon;
                  const selected = typeForm.icon === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setType("icon", key)}
                      aria-label={definition.label}
                      aria-pressed={selected}
                      title={definition.label}
                      className={cn(
                        "tap flex h-8 items-center justify-center rounded-(--radius-sm) border transition",
                        selected
                          ? "border-(--km-primary) bg-(--km-primary)/10 text-(--km-primary)"
                          : "border-edge bg-surface text-quiet hover:border-(--km-primary)/40 hover:text-body"
                      )}
                    >
                      <Icon className="h-4 w-4" strokeWidth={1.9} aria-hidden />
                    </button>
                  );
                })}
              </div>
            </div>
          </Field>
          <div className="flex flex-wrap items-center gap-2 sm:col-span-2">
            <Button type="submit" size="sm" disabled={typeBusy}>
              {typeForm.id ? <Pencil className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
              {typeForm.id ? "Save business type" : "Add business type"}
            </Button>
            {typeForm.id && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  setTypeForm(EMPTY_TYPE_FORM);
                  setTypeError(null);
                }}
              >
                <X className="h-4 w-4" /> Cancel
              </Button>
            )}
            <label className="flex cursor-pointer items-center gap-2 text-xs font-bold">
              <input
                type="checkbox"
                checked={typeForm.isActive}
                onChange={(e) => setType("isActive", e.target.checked)}
              />
              Visible to shoppers and vendors
            </label>
          </div>
        </form>
      </Card>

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
                <div className="flex min-w-0 items-center gap-2">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-(--radius-sm) bg-mist text-body">
                    <BizIcon name={t.icon} className="h-4 w-4" />
                  </span>
                  <p className="min-w-0 truncate text-sm font-extrabold">
                    {t.name}{" "}
                    <span className="ml-1 rounded-full bg-mist px-2 py-0.5 text-[10px] font-bold text-quiet">
                      {t.flowType} flow
                    </span>
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => startTypeEdit(t)}
                    className="tap rounded-(--radius-sm) border border-edge p-1.5 text-quiet hover:text-body"
                    aria-label={`Edit ${t.name}`}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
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
              </div>
              <p className="mt-1 text-[11px] text-quiet">
                {t.group} · {t.count} active stores
                {t.starters.length > 0 && <> · starters: {t.starters.slice(0, 3).join(", ")}{t.starters.length > 3 ? "…" : ""}</>}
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
                    {z.countyName} · {z.storeCount} stores · /{z.slug}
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
            if (zoneName.trim().length < 2 || !effectiveCountyId) return;
            const ok = await act("zoneAdd", {
              name: zoneName.trim(),
              countyId: Number(effectiveCountyId),
            });
            if (ok) setZoneName("");
          }}
          className="mt-4 flex gap-2"
        >
          <select
            value={effectiveCountyId}
            onChange={(e) => setZoneCountyId(e.target.value)}
            className="admin-in"
            aria-label="County for the new zone"
            required
          >
            <option value="">County…</option>
            {data.counties.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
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



