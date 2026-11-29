"use client";

import Link from "next/link";
import { MessageCircle, Phone, TrendingUp } from "lucide-react";
import { Img } from "@/components/Img";
import { SaveButton } from "@/components/wishlist/SaveButton";
import { Card, OverlayBadge } from "@/components/ui";
import { cn, ksh, timeAgo } from "@/lib/utils";

export interface MarketplaceListingCardData {
  id: number;
  title: string;
  description: string | null;
  price: number;
  category: string;
  condition: string;
  image: string | null;
  sellerName: string;
  sellerPhone: string;
  isNegotiable: boolean;
  kind?: "item" | "service";
  rateNote?: string | null;
  boosted?: boolean;
  likeCount?: number;
  createdAt: string;
}

export function MarketplaceListingCard({
  listing,
  onMessage,
}: {
  listing: MarketplaceListingCardData;
  onMessage?: (message: string) => void;
}) {
  const isService = listing.kind === "service";
  const href = isService ? `/services/${listing.id}` : `/marketplace/${listing.id}`;
  const waText = encodeURIComponent(`Hi, is the ${listing.title} still available?`);

  return (
    <Card as="article" hover className="group flex flex-col overflow-hidden">
      <div className="relative">
        <Link href={href} className="block tap" aria-label={`View ${listing.title}`}>
          <Img src={listing.image} alt={listing.title} className="h-36 sm:h-40" zoom />
        </Link>
        <div className="absolute left-2 top-2 flex max-w-[75%] flex-col items-start gap-1">
          <OverlayBadge tone="ink">
            <span className="truncate">{listing.category}</span>
          </OverlayBadge>
          {listing.boosted && (
            <OverlayBadge tone="brand">
              <TrendingUp className="h-3 w-3" /> Boosted
            </OverlayBadge>
          )}
        </div>
        <div className="absolute right-2 top-2 z-10">
          <SaveButton
            overlay
            size="sm"
            draft={{
              kind: "listing",
              id: listing.id,
              title: listing.title,
              image: listing.image ?? undefined,
              price: listing.price,
              subtitle: `${listing.category} · Marketplace`,
              sellerName: listing.sellerName,
              sellerPhone: listing.sellerPhone,
            }}
          />
        </div>
      </div>

      <div className="flex flex-1 flex-col p-3">
        <Link href={href} className="tap">
          <p className="line-clamp-1 text-[13px] font-extrabold leading-tight">{listing.title}</p>
        </Link>
        {listing.description && (
          <p className="mt-1 line-clamp-1 text-[11px] text-quiet">{listing.description}</p>
        )}
        <div className="mt-2 flex items-baseline justify-between gap-2">
          <span className="price font-display text-base font-extrabold">
            {isService ? listing.rateNote ?? ksh(listing.price) : ksh(listing.price)}
          </span>
          {(listing.likeCount ?? 0) > 0 && (
            <span className="shrink-0 text-[10px] font-bold text-quiet">
              {listing.likeCount} saved
            </span>
          )}
        </div>
        <p className="mt-1 truncate text-[10px] text-quiet">
          {listing.sellerName} · {timeAgo(listing.createdAt)}
        </p>

        <div className="relative z-10 mt-auto flex gap-1.5 pt-3">
          <a
            href={`tel:${listing.sellerPhone}`}
            className="tap flex flex-1 items-center justify-center gap-1 rounded-full py-2 text-[11px] font-extrabold text-white transition hover:brightness-110"
            style={{ background: "var(--km-primary)" }}
          >
            <Phone className="h-3 w-3" /> Call
          </a>
          <a
            href={`https://wa.me/${listing.sellerPhone.replace(/^0/, "254")}?text=${waText}`}
            target="_blank"
            rel="noreferrer"
            className="tap flex flex-1 items-center justify-center gap-1 rounded-full border border-edge py-2 text-[11px] font-extrabold transition hover:border-(--km-primary)/40"
          >
            <MessageCircle className="h-3 w-3" /> Chat
          </a>
          {onMessage && (
            <button
              type="button"
              onClick={() => onMessage("Report received. We'll review it within 24 hours.")}
              className={cn(
                "tap flex items-center justify-center rounded-full border border-edge px-2.5 text-[10px] font-bold text-quiet",
                "transition hover:border-danger/40 hover:text-danger",
              )}
            >
              Report
            </button>
          )}
        </div>
      </div>
    </Card>
  );
}
