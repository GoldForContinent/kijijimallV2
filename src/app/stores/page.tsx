import type { Metadata } from "next";
import { and, desc, eq } from "drizzle-orm";
import { ArrowRight, BadgeCheck, MapPin, Store as StoreIcon } from "lucide-react";
import { db } from "@/db";
import { businessTypes, stores, zones } from "@/db/schema";
import { Button } from "@/components/ui";
import { PageHero } from "@/components/PageHero";
import { StoreGrid, type StoreCard } from "@/components/StoreGrid";
import { getActiveBusinessTypes, isStorefrontGroup } from "@/lib/business-types";
import { getActiveZone } from "@/lib/zone";
import { pageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const zone = await getActiveZone();
  const zoneName = zone?.name ?? "Rafiki";
  return pageMetadata({
    title: `Stores in ${zoneName}`,
    description: `Browse verified minimarts, kitchens, pharmacies and other local stores serving ${zoneName} on PataKaribu.`,
    path: "/stores",
  });
}

export default async function StoresPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string | string[]; group?: string | string[] }>;
}) {
  const zone = await getActiveZone();
  const zoneId = zone?.id ?? 0;
  const zoneName = zone?.name ?? "Rafiki";

  const [allTypes, rows] = await Promise.all([
    getActiveBusinessTypes(),
    db
      .select({
        id: stores.id,
        slug: stores.slug,
        name: stores.name,
        tagline: stores.tagline,
        cover: stores.cover,
        rating: stores.rating,
        reviewCount: stores.reviewCount,
        deliveryFee: stores.deliveryFee,
        prepMinutes: stores.prepMinutes,
        isOpen: stores.isOpen,
        isVerified: stores.isVerified,
        badge: stores.badge,
        typeSlug: businessTypes.slug,
        typeName: businessTypes.name,
        typeGroup: businessTypes.group,
        zoneSlug: zones.slug,
      })
      .from(stores)
      .innerJoin(businessTypes, eq(stores.businessTypeId, businessTypes.id))
      .innerJoin(zones, eq(stores.zoneId, zones.id))
      .where(
        and(
          eq(stores.isVerified, true),
          eq(stores.status, "approved"),
          eq(stores.zoneId, zoneId),
          eq(businessTypes.isActive, true)
        )
      )
      .orderBy(desc(stores.rating), desc(stores.reviewCount)),
  ]);

  const query = await searchParams;
  const types = allTypes.filter((type) => isStorefrontGroup(type.group));
  const rawType = Array.isArray(query.type) ? query.type[0] : query.type;
  const rawGroup = Array.isArray(query.group) ? query.group[0] : query.group;
  const activeType = rawType && types.some((t) => t.slug === rawType) ? rawType : null;
  const activeGroup = rawGroup && types.some((t) => t.group === rawGroup) ? rawGroup : null;

  const cards: StoreCard[] = rows.filter((s) => isStorefrontGroup(s.typeGroup));

  return (
    <main className="mx-auto max-w-6xl px-4 pb-28 pt-4 md:pb-16 md:pt-6">
      <PageHero
        eyebrow="Shop local"
        icon={<StoreIcon className="h-3 w-3" />}
        title={`Stores in ${zoneName}`}
        sub="Verified shops, kitchens and service partners serving your mtaani. Pick one to browse its menu and offers."
        meta={[
          { icon: <BadgeCheck className="h-3.5 w-3.5" />, label: `${cards.length} verified` },
          { icon: <MapPin className="h-3.5 w-3.5" />, label: zoneName },
        ]}
        action={
          <Button href="/deals" variant="accent" size="sm">
            See hot deals <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        }
      />
      <div className="mt-6">
        <StoreGrid
          key={`${activeType ?? "all"}-${activeGroup ?? "all"}`}
          stores={cards}
          zoneName={zoneName}
          zoneSlug={zone?.slug ?? "rafiki"}
          types={types}
          initialType={activeType}
          initialGroup={activeGroup}
          showTypeBrowser
        />
      </div>
    </main>
  );
}
