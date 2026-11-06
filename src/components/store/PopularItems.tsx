"use client";

import { Flame, TrendingUp } from "lucide-react";
import { Card, Badge } from "@/components/ui";
import { ksh } from "@/lib/utils";
import { Img } from "@/components/Img";
import Link from "next/link";

interface PopularItem {
  id: number;
  name: string;
  price: number;
  image?: string | null;
  storeSlug: string;
  salesCount?: number;
}

interface PopularItemsProps {
  items: PopularItem[];
  storeSlug: string;
}

export function PopularItems({ items, storeSlug }: PopularItemsProps) {
  if (items.length === 0) return null;

  const topItems = items.slice(0, 6);

  return (
    <section className="mt-8">
      <div className="flex items-center gap-2">
        <Flame className="h-5 w-5" style={{ color: "var(--km-accent)" }} />
        <h3 className="font-display text-lg font-extrabold">Popular items</h3>
      </div>
      <p className="mt-1 text-sm text-quiet">Most ordered by customers this week</p>
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-6">
        {topItems.map((item) => (
          <Link
            key={item.id}
            href={`/store/${storeSlug}`}
            className="tap group"
          >
            <Card hover className="overflow-hidden">
              <div className="relative">
                <Img
                  src={item.image}
                  alt={item.name}
                  className="h-24 w-full object-cover transition group-hover:scale-105"
                />
                {item.salesCount && item.salesCount > 10 && (
                  <Badge
                    tone="accent"
                    className="absolute left-2 top-2 flex items-center gap-1 text-[10px]"
                  >
                    <TrendingUp className="h-3 w-3" /> {item.salesCount} orders
                  </Badge>
                )}
              </div>
              <div className="p-3">
                <p className="truncate text-xs font-bold">{item.name}</p>
                <p className="price mt-1 text-sm font-extrabold">{ksh(item.price)}</p>
              </div>
            </Card>
          </Link>
        ))}
      </div>
    </section>
  );
}
