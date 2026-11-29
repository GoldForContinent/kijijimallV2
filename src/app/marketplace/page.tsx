import { JsonLd } from "@/components/seo/JsonLd";
import { MarketplaceHome } from "@/components/marketplace/MarketplaceHome";
import { queryListings } from "@/lib/listings";
import { getMarketplaceCategories } from "@/lib/marketplace-taxonomy";
import { breadcrumbJsonLd, pageMetadata } from "@/lib/seo";
import { getActiveZone } from "@/lib/zone";

export const dynamic = "force-dynamic";

export const metadata = pageMetadata({
  title: "Marketplace near you",
  description:
    "Browse local marketplace posts, from household finds to farm produce. Compare prices and contact neighbours directly on PataKaribu.",
  path: "/marketplace",
});

const PAGE_SIZE = 20;

export default async function MarketplacePage() {
  const [zone, categories] = await Promise.all([getActiveZone(), getMarketplaceCategories(true)]);
  const zoneId = zone?.id ?? 1;
  const result = await queryListings({
    page: 1,
    limit: PAGE_SIZE,
    zoneId,
    kind: "item",
    sort: "trending",
  });

  return (
    <>
      <JsonLd
        value={breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Marketplace", path: "/marketplace" },
        ])}
      />
      <MarketplaceHome
        categories={categories}
        initial={result.data}
        initialHasMore={result.hasMore}
        zoneName={zone?.name ?? "Rafiki"}
        zoneId={zoneId}
        pageSize={PAGE_SIZE}
      />
    </>
  );
}
