import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/seo/JsonLd";
import { CategoryBrowser } from "@/components/marketplace/CategoryBrowser";
import { getActiveZone } from "@/lib/zone";
import { queryListings } from "@/lib/listings";
import { getMarketplaceCategories } from "@/lib/marketplace-taxonomy";
import {
  categoryHref,
  findCategoryByPath,
  categoryPathById,
} from "@/lib/marketplace-taxonomy-core";
import { breadcrumbJsonLd, pageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 20;

async function resolve(slug: string[]) {
  const categories = await getMarketplaceCategories(true);
  const category = findCategoryByPath(categories, slug.map((part) => decodeURIComponent(part)));
  if (!category) return null;
  const path = categoryPathById(categories, category.id);
  return { categories, category, path };
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string[] }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const resolved = await resolve(slug);
  if (!resolved) return pageMetadata({ title: "Category not found", description: "This marketplace category is not available.", path: "/marketplace" });
  const { category, path } = resolved;
  const zone = await getActiveZone();
  const zoneName = zone?.name ?? "Rafiki";
  const titlePath = path.map((item) => item.name).join(" · ");
  return pageMetadata({
    title: `${titlePath} in ${zoneName}`,
    description:
      category.description?.trim() ||
      `Browse ${category.name} posts from neighbours in ${zoneName}. Compare prices, call the poster directly, and find local ${category.kind === "service" ? "service providers" : "deals"} on PataKaribu.`,
    path: categoryHref(path.map((item) => item.slug)),
  });
}

export default async function MarketplaceCategoryPage({
  params,
}: {
  params: Promise<{ slug: string[] }>;
}) {
  const { slug } = await params;
  const resolved = await resolve(slug);
  if (!resolved) notFound();
  const { categories, category, path } = resolved;
  const zone = await getActiveZone();
  const zoneName = zone?.name ?? "Rafiki";
  const zoneId = zone?.id ?? 1;

  const [result, children] = await Promise.all([
    queryListings({
      page: 1,
      limit: PAGE_SIZE,
      zoneId,
      kind: category.kind,
      categoryId: category.id,
      sort: "trending",
    }),
    Promise.resolve(categories.filter((item) => item.parentId === category.id)),
  ]);

  return (
    <>
      <JsonLd
        value={breadcrumbJsonLd([
          { name: "Marketplace", path: "/marketplace" },
          ...path.map((item, index) => ({
            name: item.name,
            path: categoryHref(path.slice(0, index + 1).map((entry) => entry.slug)),
          })),
        ])}
      />
      <CategoryBrowser
        category={category}
        path={path}
        childCategories={children}
        initial={result.data}
        zoneName={zoneName}
        zoneId={zoneId}
        initialHasMore={result.hasMore}
        pageSize={PAGE_SIZE}
      />
    </>
  );
}
