import Link from "next/link";
import { BadgeCheck, Bike, Clock, Star } from "lucide-react";
import { Img } from "@/components/Img";
import { OverlayBadge } from "@/components/ui";
import type { BusinessGroup } from "@/db/schema";
import { cn, ksh, stars } from "@/lib/utils";

export interface StoreCardData {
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
  typeGroup?: BusinessGroup;
  zoneSlug: string;
}

/** Shared store preview used by the Stores directory and homepage gateway. */
export function StoreCard({ store, className }: { store: StoreCardData; className?: string }) {
  return (
    <Link
      href={`/store/${store.slug}`}
      className={cn("card card-hover tap group block overflow-hidden", className)}
    >
      <div className="relative">
        <Img src={store.cover} alt={store.name} className="h-24 sm:h-28" zoom />
        <div className="absolute left-2 top-2">
          <OverlayBadge tone={store.isOpen ? "brand" : "ink"}>
            {store.isOpen ? "Open" : "Closed"}
          </OverlayBadge>
        </div>
        {store.isVerified && (
          <span
            className="absolute right-2 top-2 flex items-center gap-1 rounded-full bg-surface/95 px-1.5 py-0.5 text-[10px] font-extrabold shadow-sm backdrop-blur-sm"
            style={{ color: "var(--km-primary)" }}
          >
            <BadgeCheck className="h-3 w-3" />
            <span className="hidden sm:inline">{store.badge === "licensed" ? "Licensed" : "Verified"}</span>
          </span>
        )}
      </div>
      <div className="p-2.5">
        <p className="font-display truncate text-[13px] font-bold">{store.name}</p>
        <p className="mt-1 flex items-center gap-1 text-[11px] text-quiet">
          <Star className="h-3 w-3 shrink-0 fill-gold text-gold" />
          <span className="font-bold text-body/70">{stars(store.rating)}</span>
          <span className="truncate">({store.reviewCount})</span>
          <span className="hidden text-faint sm:inline">·</span>
          <span className="hidden truncate sm:inline">{store.typeName}</span>
        </p>
        <p className="mt-1.5 flex items-center gap-2 text-[10px] font-semibold text-quiet">
          <span className="flex items-center gap-1">
            <Bike className="h-3 w-3" /> {ksh(store.deliveryFee)}
          </span>
          <span className="flex items-center gap-1">
            <Clock className="h-3 w-3" /> ~{store.prepMinutes} min
          </span>
        </p>
      </div>
    </Link>
  );
}
