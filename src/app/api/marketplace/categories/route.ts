import { NextResponse } from "next/server";
import { buildCategoryTree, type MarketplaceCategoryKind } from "@/lib/marketplace-taxonomy-core";
import { getCategoryOptions, getMarketplaceCategories } from "@/lib/marketplace-taxonomy";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const rawKind = searchParams.get("kind");
  const kind: MarketplaceCategoryKind | undefined =
    rawKind === "item" || rawKind === "service" ? rawKind : undefined;

  const rows = await getMarketplaceCategories(true);
  return NextResponse.json({
    ok: true,
    data: rows,
    tree: buildCategoryTree(rows.filter((row) => (kind ? row.kind === kind : true))),
    options: await getCategoryOptions(kind),
  });
}
