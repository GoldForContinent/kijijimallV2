"use client";

import { Store as StoreIcon, ArrowRight } from "lucide-react";
import { Card, Badge } from "@/components/ui";
import { ksh, stars } from "@/lib/utils";
import { Img } from "@/components/Img";
import Link from "next/link";

interface SimilarStore {
  id: number;
  slug: string;
  name: string;
  tagline?: string | null;
  cover?: string | null;
  rating: number;
  reviewCount: number;
  deliveryFee: number;
  typeName: string;
  isOpen: boolean;
  isVerified: boolean;
}

interface SimilarStoresProps {
  stores: SimilarStore[];
  currentStoreId: number;
  currentStoreName: string;
}

export function SimilarStores({ stores, currentStoreId, currentStoreName }: SimilarStoresProps) {
  if (stores.length === 0) return null;

  const similarStores = stores.filter((s) => s.id !== currentStoreId).slice(0, 4);

  if (similarStores.length === 0) return null;

  return (
    <section className="mt-10">
      <h3 className="font-display text-lg font-extrabold">Similar stores near you</h3>
      <p className="mt-1 text-sm text-quiet">Like {currentStoreName}? You might also like these</p>
      <div className="mt-4 flex flex-col gap-3 md:grid md:grid-cols-2 md:gap-3 lg:grid-cols-3 lg:gap-4">
        {similarStores.map((store) => (
          <Link
            key={store.id}
            href={`/store/${store.slug}`}
            className="tap group block"
          >
            <Card hover className="flex h-full flex-col overflow-hidden">
              <div className="relative">
                <Img
                  src={store.cover}
                  alt={store.name}
                  className="h-32 w-full object-cover transition group-hover:scale-105"
                />
                {store.isVerified && (
                  <Badge
                    tone="brand"
                    className="absolute left-2 top-2 text-[10px]"
                  >
                    Verified
                  </Badge>
                )}
              </div>
              <div className="flex flex-1 flex-col p-3">
                <p className="truncate text-xs font-bold">{store.name}</p>
                {store.tagline && (
                  <p className="mt-0.5 truncate text-[11px] text-quiet">{store.tagline}</p>
                )}
                <div className="mt-2 flex items-center gap-1 text-[11px] text-quiet">
                  <StoreIcon className="h-3 w-3" />
                  {store.typeName}
                </div>
                <div className="mt-auto flex items-center justify-between pt-2">
                  <div className="flex items-center gap-1">
                    <span className="text-xs font-bold">{stars(store.rating)}</span>
                    <span className="text-[10px] text-quiet">({store.reviewCount})</span>
                  </div>
                  <Badge tone={store.isOpen ? "positive" : "danger"} className="text-[10px]">
                    {store.isOpen ? "Open" : "Closed"}
                  </Badge>
                </div>
              </div>
            </Card>
          </Link>
        ))}
      </div>
    </section>
  );
}
