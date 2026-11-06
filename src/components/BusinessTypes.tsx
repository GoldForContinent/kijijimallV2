import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { GROUPS, type BusinessGroup } from "@/lib/catalogue";
import { BizIcon } from "@/components/BizIcon";

export interface GroupCount {
  key: BusinessGroup;
  /** number of live stores in this group's flows */
  stores: number;
  /** number of business types enabled in this group */
  types: number;
}

/* Cycle the three palette pillars so the row reads as a balanced, lively mix
   of ink / orange / emerald instead of a wall of green. */
const PALETTE = ["var(--km-ink)", "var(--km-accent)", "var(--km-primary)"];

/* Representative icon per group — the first catalogue entry in each group. */
const GROUP_ICON: Record<BusinessGroup, string> = {
  shop: "store",
  food: "utensils",
  reorder: "droplets",
  listing: "tag",
  services: "wrench",
  pharmacy: "cross",
  housing: "home",
};

/**
 * The "What are you looking for?" row on the homepage. Presenting the six
 * flow *groups* rather than 28 individual trades keeps the row scannable and
 * scales forever — the full catalogue lives at /catalogue.
 */
export function BusinessTypes({ groups }: { groups: GroupCount[] }) {
  const shown = GROUPS.filter((g) => groups.some((x) => x.key === g.key && x.types > 0));

  return (
    <div className="no-scrollbar -mx-4 flex gap-3.5 overflow-x-auto px-4 pb-1">
      {shown.map((g, i) => {
        const counts = groups.find((x) => x.key === g.key);
        const hue = PALETTE[i % PALETTE.length];
        return (
          <Link
            key={g.key}
            href={`/catalogue#${g.key}`}
            className="card card-hover tap group relative flex w-[158px] shrink-0 flex-col gap-3 overflow-hidden p-4"
          >
            <span
              className="flex h-11 w-11 items-center justify-center rounded-(--radius-sm) transition group-hover:scale-105"
              style={{
                background: `color-mix(in srgb, ${hue} 12%, var(--km-surface))`,
                color: `color-mix(in srgb, ${hue} 80%, var(--km-body))`,
              }}
            >
              <BizIcon name={GROUP_ICON[g.key]} className="h-5 w-5" />
            </span>
            <span>
              <span className="block text-sm font-bold leading-tight">{g.label}</span>
              <span className="mt-0.5 block text-[11px] font-semibold text-quiet">
                {counts && counts.stores > 0
                  ? `${counts.stores} ${counts.stores === 1 ? "store" : "stores"}`
                  : `${counts?.types ?? 0} ${counts?.types === 1 ? "kind" : "kinds"}`}
              </span>
            </span>
            <ArrowUpRight className="absolute right-3 top-3 h-4 w-4 text-faint opacity-0 transition group-hover:opacity-100" />
          </Link>
        );
      })}
    </div>
  );
}
