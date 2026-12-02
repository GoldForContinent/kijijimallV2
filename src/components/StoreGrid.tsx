"use client";

import { useEffect, useMemo, useState } from "react";
import { MapPin, Star, Store } from "lucide-react";
import { BusinessTypeBrowser } from "@/components/business/BusinessTypeBrowser";
import type { BusinessTypeView } from "@/lib/business-types";
import { ZONE_CHANGE_EVENT, type ZoneChangeDetail } from "@/lib/zone-client";
import { StoreCard as StorePreviewCard, type StoreCardData } from "./store/StoreCard";
import { Chip, EmptyState } from "./ui";

/** Re-exported for the existing Stores and search pages. */
export type StoreCard = StoreCardData;

type QuickFilter = "all" | "open" | "rating" | "top";

export function StoreGrid({
  stores,
  zoneName,
  zoneSlug: initialZoneSlug,
  types = [],
  initialType = null,
  initialGroup = null,
  showTypeBrowser = false,
}: {
  stores: StoreCardData[];
  zoneName: string;
  zoneSlug: string;
  types?: BusinessTypeView[];
  initialType?: string | null;
  initialGroup?: string | null;
  showTypeBrowser?: boolean;
}) {
  const [filter, setFilter] = useState<QuickFilter>("all");
  const [type, setType] = useState<string | null>(initialType);
  const [group, setGroup] = useState<string | null>(initialGroup);
  const [zoneSlug, setZoneSlug] = useState<string>(initialZoneSlug);

  useEffect(() => {
    const onZoneChange = (event: Event) => {
      const detail = (event as CustomEvent<ZoneChangeDetail>).detail;
      if (!detail?.slug) return;
      setZoneSlug(detail.slug);
      setType(null);
      setGroup(null);
      setFilter("all");
    };
    window.addEventListener(ZONE_CHANGE_EVENT, onZoneChange);
    return () => window.removeEventListener(ZONE_CHANGE_EVENT, onZoneChange);
  }, []);

  const inZone = useMemo(() => stores.filter((s) => s.zoneSlug === zoneSlug), [stores, zoneSlug]);

  const counts = useMemo(() => {
    const result: Record<string, number> = {};
    for (const store of inZone) result[store.typeSlug] = (result[store.typeSlug] ?? 0) + 1;
    return result;
  }, [inZone]);

  const visible = useMemo(() => {
    let list = inZone;
    if (type) list = list.filter((s) => s.typeSlug === type);
    else if (group) list = list.filter((s) => s.typeGroup === group);

    if (filter === "open") list = list.filter((s) => s.isOpen);
    else if (filter === "rating") list = list.filter((s) => s.rating >= 4);
    else if (filter === "top") list = [...list].sort((a, b) => b.rating - a.rating);
    return list;
  }, [inZone, type, group, filter]);

  const selectedTypeName = type ? types.find((t) => t.slug === type)?.name ?? type : null;

  return (
    <div>
      {showTypeBrowser && types.length > 0 && (
        <div className="mb-5">
          <div className="mb-2.5 flex items-center justify-between gap-3">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-quiet">
              Shop by business type
            </p>
            <span className="flex items-center gap-1 text-[11px] font-bold text-quiet">
              <MapPin className="h-3.5 w-3.5" /> {zoneName}
            </span>
          </div>
          <BusinessTypeBrowser
            types={types}
            variant="stores"
            activeSlug={type}
            activeGroup={group}
            counts={counts}
            totalStores={inZone.length}
          />
        </div>
      )}

      <div className="no-scrollbar -mx-4 mb-5 flex gap-2 overflow-x-auto px-4">
        <span className="tap inline-flex shrink-0 items-center gap-1.5 rounded-full border border-edge bg-mist/50 px-4 py-2 text-xs font-bold text-body/60">
          <MapPin className="h-3.5 w-3.5" /> {zoneName}
        </span>
        <Chip active={filter === "all"} onClick={() => setFilter("all")}>
          Any
        </Chip>
        <Chip active={filter === "open"} onClick={() => setFilter("open")}>
          Open now
        </Chip>
        <Chip active={filter === "rating"} onClick={() => setFilter("rating")}>
          <Star className="mr-1 h-3 w-3 fill-gold text-gold" /> 4★+
        </Chip>
        <Chip active={filter === "top"} onClick={() => setFilter("top")}>
          Top rated
        </Chip>
      </div>

      {visible.length === 0 ? (
        <EmptyState
          icon={<Store className="h-6 w-6" />}
          title={inZone.length === 0 ? `No stores in ${zoneName} yet` : "No stores match this filter"}
          sub={
            inZone.length === 0
              ? `We're onboarding partners in ${zoneName}. Check back soon, or switch zones to browse nearby shops.`
              : selectedTypeName
                ? `No ${selectedTypeName} stores in ${zoneName} match these filters yet. Try another business type or clear the filters.`
                : `Nothing in ${zoneName} fits that combination yet. Try another filter.`
          }
        />
      ) : (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {visible.map((s) => (
            <StorePreviewCard key={s.id} store={s} />
          ))}
        </div>
      )}
    </div>
  );
}
