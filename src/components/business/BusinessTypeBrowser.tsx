import Link from "next/link";
import { ArrowUpRight, Store } from "lucide-react";
import { BizIcon } from "@/components/BizIcon";
import type { BusinessGroupCount, BusinessTypeView } from "@/lib/business-types";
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
  if (variant === "stores") {
    const allCount = totalStores ?? types.reduce((sum, type) => sum + (counts?.[type.slug] ?? 0), 0);
    const allActive = !activeSlug && !activeGroup;
    return (
      <div className={cn("grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6", className)}>
        <BusinessTypeTile
          href={basePath}
          label="All stores"
          detail={`${allCount} ${allCount === 1 ? "store" : "stores"}`}
          icon={<Store className="h-4 w-4" />}
          active={allActive}
        />
        {types.map((type, index) => {
          const count = counts?.[type.slug] ?? 0;
          return (
            <BusinessTypeTile
              key={type.id}
              href={`${basePath}?type=${encodeURIComponent(type.slug)}`}
              label={type.name}
              detail={`${count} ${count === 1 ? "store" : "stores"}`}
              icon={<BizIcon name={type.icon} className="h-4 w-4" />}
              active={activeSlug === type.slug}
              hue={PALETTE[index % PALETTE.length]}
            />
          );
        })}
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
                href={`${basePath}?group=${encodeURIComponent(group.key)}`}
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

      {types.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-0.5 text-[11px] font-extrabold uppercase tracking-wider text-faint">
            Jump to a trade
          </span>
          {types.map((type) => {
            const count = counts?.[type.slug] ?? 0;
            return (
              <Link
                key={type.id}
                href={`${basePath}?type=${encodeURIComponent(type.slug)}`}
                className="tap inline-flex items-center gap-1.5 rounded-full border border-edge bg-surface px-3 py-1.5 text-[11px] font-bold text-body/75 transition hover:border-(--km-primary)/40 hover:text-body"
              >
                <BizIcon name={type.icon} className="h-3.5 w-3.5" />
                {type.name}
                {count > 0 && <span className="text-[10px] font-semibold text-faint">{count}</span>}
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

const PALETTE = ["var(--km-ink)", "var(--km-accent)", "var(--km-primary)"];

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
