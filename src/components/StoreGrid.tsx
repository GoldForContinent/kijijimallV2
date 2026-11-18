"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { BadgeCheck, Bike, Clock, Star, Store } from "lucide-react";
import { cn, ksh, stars } from "@/lib/utils";
import { ZONE_CHANGE_EVENT, type ZoneChangeDetail } from "@/lib/zone-client";
import { Img } from "./Img";
import { Chip, EmptyState, OverlayBadge } from "./ui";

export interface StoreCard {
  id: number;
  slug: string;
  name: string;
  tagline: string | null;
  cover: string | null;
  rating: number;
  reviewCount: number;
  deliveryFee: number;
  prepMinutes: number;
  isOpen: boolean;
  isVerified: boolean;
  badge: string | null;
  typeSlug: string;
  typeName: string;
  zoneSlug: string;
}

export function StoreGrid({
  stores,
  zoneName,
  zoneSlug: initialZoneSlug,
}: {
  stores: StoreCard[];
  zoneName: string;
  zoneSlug: string;
}) {
  const [filter, setFilter] = useState<string>("all");
  const [zoneSlug, setZoneSlug] = useState<string>(initialZoneSlug);

  useEffect(() => {
    const onZoneChange = (event: Event) => {
      const detail = (event as CustomEvent<ZoneChangeDetail>).detail;
      if (!detail?.slug) return;
      setZoneSlug(detail.slug);
      setFilter("all");
    };
    window.addEventListener(ZONE_CHANGE_EVENT, onZoneChange);
    return () => window.removeEventListener(ZONE_CHANGE_EVENT, onZoneChange);
  }, []);

  const inZone = useMemo(() => stores.filter((s) => s.zoneSlug === zoneSlug), [stores, zoneSlug]);

  const typeChips = useMemo(
    () => ["all", ...Array.from(new Set(inZone.map((s) => s.typeSlug)))],
    [inZone]
  );

  const visible = useMemo(() => {
    let list = inZone;
    if (filter === "open") list = list.filter((s) => s.isOpen);
    else if (filter === "top") list = [...list].sort((a, b) => b.rating - a.rating);
    else if (filter !== "all") list = list.filter((s) => s.typeSlug === filter);
    return list;
  }, [inZone, filter]);

  return (
    <div>
      <div className="no-scrollbar -mx-4 mb-5 flex gap-2 overflow-x-auto px-4">
        <Chip active={filter === "all"} onClick={() => setFilter("all")}>
          All
        </Chip>
        {typeChips.slice(1).map((t) => (
          <Chip key={t} active={filter === t} onClick={() => setFilter(t)}>
            {labelFor(t)}
          </Chip>
        ))}
        <Chip active={filter === "open"} onClick={() => setFilter("open")}>
          Open now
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
              ? `We're onboarding partners in ${zoneName}. Check back soon — or switch zones to browse nearby shops.`
              : `Nothing in ${zoneName} fits that combination yet — try another filter.`
          }
        />
      ) : (
        <div className="grid grid-cols-2 gap-3.5 md:grid-cols-3 lg:grid-cols-4">
          {visible.map((s) => (
            <Link
              key={s.id}
              href={`/store/${s.slug}`}
              className="card card-hover tap group block overflow-hidden"
            >
              <div className="relative">
                <Img src={s.cover} alt={s.name} className="h-28 md:h-32" zoom />
                <div className="absolute left-2 top-2">
                  <OverlayBadge tone={s.isOpen ? "brand" : "ink"}>
                    {s.isOpen ? "Open" : "Closed"}
                  </OverlayBadge>
                </div>
                {s.isVerified && (
                  <span
                    className="absolute right-2 top-2 flex items-center gap-1 rounded-full bg-surface/95 px-2 py-0.5 text-[10px] font-extrabold shadow-sm backdrop-blur-sm"
                    style={{ color: "var(--km-primary)" }}
                  >
                    <BadgeCheck className="h-3 w-3" />
                    {s.badge === "licensed" ? "Licensed" : "Verified"}
                  </span>
                )}
              </div>
              <div className="p-3">
                <p className="font-display truncate text-sm font-bold">{s.name}</p>
                <p className="mt-1 flex items-center gap-1 text-xs text-quiet">
                  <Star className="h-3 w-3 fill-gold text-gold" />
                  <span className="font-bold text-body/70">{stars(s.rating)}</span>
                  <span>({s.reviewCount})</span>
                  <span className="text-faint">·</span>
                  <span className="truncate">{s.typeName}</span>
                </p>
                <p className="mt-2 flex items-center gap-2.5 text-[11px] font-semibold text-quiet">
                  <span className="flex items-center gap-1">
                    <Bike className="h-3.5 w-3.5" /> {ksh(s.deliveryFee)}
                  </span>
                  <span className="flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" /> ~{s.prepMinutes} min
                  </span>
                </p>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

function labelFor(slug: string): string {
  const map: Record<string, string> = {
    minimart: "Minimarts",
    restaurant: "Food",
    bakery: "Bakery",
    water: "Water",
    pharmacy: "Pharmacy",
  };
  return map[slug] ?? slug;
}
