"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, ChevronDown, ChevronUp, Store } from "lucide-react";
import { BizIcon } from "@/components/BizIcon";
import type { BusinessGroupCount, BusinessTypeView } from "@/lib/business-types";
import { STOREFRONT_GROUPS } from "@/lib/business-groups";
import { cn } from "@/lib/utils";

/**
 * One business-type browser, two customer-facing layouts.
 *
 * `home` keeps the editorial group cards and adds a slim strip of individual
 * trades. `stores` is a compact, always-visible wrapped grid that doubles as
 * the store filter. Both render the same DB-backed `business_types` rows.
 */
export function BusinessTypeBrowser({
  types,
  groups = [],
  variant = "home",
  activeSlug,
  activeGroup,
  counts,
  totalStores,
  basePath = "/stores",
  className,
}: {
  types: BusinessTypeView[];
  groups?: BusinessGroupCount[];
  variant?: "home" | "stores";
  activeSlug?: string | null;
  activeGroup?: string | null;
  counts?: Record<string, number>;
  totalStores?: number;
  basePath?: string;
  className?: string;
}) {
  const [expanded, setExpanded] = useState(false);

  if (variant === "stores") {
    const allCount = totalStores ?? types.reduce((sum, type) => sum + (counts?.[type.slug] ?? 0), 0);
    const allActive = !activeSlug && !activeGroup;
    /* Put the three busiest trades first, then keep the admin's curated order
       for the rest. Store counts are the demand evidence we already have; a
       short priority list breaks ties when several trades have equal supply. */
    const busiest = [...types]
      .sort(
        (a, b) =>
          (counts?.[b.slug] ?? 0) - (counts?.[a.slug] ?? 0) ||
          popularityRank(a.slug) - popularityRank(b.slug) ||
          a.sortOrder - b.sortOrder ||
          a.name.localeCompare(b.name)
      )
      .slice(0, 3);
    const busiestIds = new Set(busiest.map((type) => type.id));
    const ranked = [...busiest, ...types.filter((type) => !busiestIds.has(type.id))];
    const rankIndex = new Map(ranked.map((type, index) => [type.id, index]));

    /* Keep the first screen calm: All stores + seven trades. The rest are one
       tap away, and a direct ?type= link always keeps its tile visible. */
    const initial = ranked.slice(0, 7);
    const activeOutside = activeSlug
      ? ranked.find((type) => type.slug === activeSlug && !initial.some((shown) => shown.id === type.id))
      : undefined;
    const visible = activeOutside ? [...initial, activeOutside] : initial;
    const canExpand = ranked.length > initial.length;

    const renderTile = (type: BusinessTypeView) => {
      const count = counts?.[type.slug] ?? 0;
      return (
        <BusinessTypeTile
          key={type.id}
          href={`${basePath}?type=${encodeURIComponent(type.slug)}`}
          label={type.name}
          detail={`${count} ${count === 1 ? "store" : "stores"}`}
          icon={<BizIcon name={type.icon} className="h-4 w-4" />}
          active={activeSlug === type.slug}
          hue={PALETTE[(rankIndex.get(type.id) ?? 0) % PALETTE.length]}
        />
      );
    };

    /* Grouped view for the expanded list: same sleek tiles, four scannable
       storefront blocks instead of a 29-item wall. */
    const grouped = expanded
      ? STOREFRONT_GROUPS.map((key) => ({
          key,
          label: SHORT_GROUP_LABEL[key],
          types: ranked.filter((type) => type.group === key),
        })).filter((group) => group.types.length > 0)
      : [];

    return (
      <div className={className}>
        {expanded ? (
          <div className="space-y-3.5">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
              <BusinessTypeTile
                href={basePath}
                label="All stores"
                detail={`${allCount} ${allCount === 1 ? "store" : "stores"}`}
                icon={<Store className="h-4 w-4" />}
                active={allActive}
              />
            </div>
            {grouped.map((group) => (
              <div key={group.key}>
                <p className="mb-1.5 text-[10px] font-extrabold uppercase tracking-wider text-faint">
                  {group.label}
                </p>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                  {group.types.map(renderTile)}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
            <BusinessTypeTile
              href={basePath}
              label="All stores"
              detail={`${allCount} ${allCount === 1 ? "store" : "stores"}`}
              icon={<Store className="h-4 w-4" />}
              active={allActive}
            />
            {visible.map(renderTile)}
          </div>
        )}

        {canExpand && (
          <button
            type="button"
            onClick={() => setExpanded((value) => !value)}
            aria-expanded={expanded}
            className="tap mt-2.5 inline-flex items-center gap-1.5 rounded-full border border-edge bg-surface px-3 py-1.5 text-[11px] font-extrabold text-quiet transition hover:border-(--km-primary)/40 hover:text-body"
          >
            {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            {expanded ? "Show fewer types" : `Show all ${ranked.length} types`}
          </button>
        )}
      </div>
    );
  }

  const shown = groups.filter((group) => group.types > 0);
  return (
    <div className={cn("space-y-4", className)}>
      {shown.length > 0 && (
        <div className="no-scrollbar -mx-4 flex gap-3.5 overflow-x-auto px-4 pb-1">
          {shown.map((group, index) => {
            /* Representative icon comes from the first active type in that
               group, so an admin icon change is reflected here immediately. */
            const firstType = types.find((type) => type.group === group.key);
            const hue = PALETTE[index % PALETTE.length];
            return (
              <Link
                key={group.key}
                href={groupHref(group.key, basePath)}
                className="card card-hover tap group relative flex w-[158px] shrink-0 flex-col gap-3 overflow-hidden p-4"
              >
                <span
                  className="flex h-11 w-11 items-center justify-center rounded-(--radius-sm) transition group-hover:scale-105"
                  style={{
                    background: `color-mix(in srgb, ${hue} 12%, var(--km-surface))`,
                    color: `color-mix(in srgb, ${hue} 80%, var(--km-body))`,
                  }}
                >
                  {firstType ? <BizIcon name={firstType.icon} className="h-5 w-5" /> : <Store className="h-5 w-5" />}
                </span>
                <span>
                  <span className="block text-sm font-bold leading-tight">{group.label}</span>
                  <span className="mt-0.5 block text-[11px] font-semibold text-quiet">
                    {group.stores > 0
                      ? `${group.stores} ${group.stores === 1 ? "store" : "stores"}`
                      : `${group.types} ${group.types === 1 ? "kind" : "kinds"}`}
                  </span>
                </span>
                <ArrowUpRight className="absolute right-3 top-3 h-4 w-4 text-faint opacity-0 transition group-hover:opacity-100" />
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

const PALETTE = ["var(--km-ink)", "var(--km-accent)", "var(--km-primary)"];

/* Short, customer-facing headings for the expanded Stores type list. */
const SHORT_GROUP_LABEL: Record<(typeof STOREFRONT_GROUPS)[number], string> = {
  shop: "Shop",
  food: "Food & drink",
  reorder: "Repeat delivery",
  pharmacy: "Pharmacy",
};

/* Known walk-in demand, used only to break equal store-count ties. */
const POPULARITY_ORDER = [
  "minimart",
  "restaurant",
  "water",
  "pharmacy",
  "bakery",
  "butchery",
  "greengrocer",
  "fast-food",
  "cafe",
  "duka",
];

function popularityRank(slug: string): number {
  const index = POPULARITY_ORDER.indexOf(slug);
  return index === -1 ? POPULARITY_ORDER.length : index;
}

/* Groups outside the storefront flow have their own pages. */
function groupHref(key: string, basePath: string): string {
  if (key === "listing") return "/marketplace";
  if (key === "services") return "/services";
  if (key === "housing") return "/housing";
  return `${basePath}?group=${encodeURIComponent(key)}`;
}

function BusinessTypeTile({
  href,
  label,
  detail,
  icon,
  active,
  hue,
}: {
  href: string;
  label: string;
  detail: string;
  icon: React.ReactNode;
  active: boolean;
  hue?: string;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "card tap flex min-w-0 items-center gap-2.5 p-2.5 text-left transition",
        active
          ? "border-(--km-primary) bg-(--km-primary)/8 shadow-sm"
          : "card-hover hover:border-(--km-primary)/40"
      )}
    >
      <span
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-(--radius-sm)"
        style={{
          background: `color-mix(in srgb, ${hue ?? "var(--km-primary)"} 13%, var(--km-surface))`,
          color: `color-mix(in srgb, ${hue ?? "var(--km-primary)"} 88%, var(--km-body))`,
        }}
      >
        {icon}
      </span>
      <span className="min-w-0">
        <span className="block truncate text-xs font-extrabold leading-tight">{label}</span>
        <span className="mt-0.5 block truncate text-[10px] font-semibold text-quiet">{detail}</span>
      </span>
    </Link>
  );
}
