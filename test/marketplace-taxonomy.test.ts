import { describe, expect, it } from "vitest";
import {
  buildCategoryTree,
  categoryHref,
  categoryOptions,
  categoryPathById,
  descendantCategoryIds,
  findCategoryByPath,
  isTrendingBoosted,
  type MarketplaceCategoryRow,
} from "../src/lib/marketplace-taxonomy-core";

function row(
  id: number,
  parentId: number | null,
  name: string,
  slug: string,
  kind: "item" | "service" = "item",
  sortOrder = id
): MarketplaceCategoryRow {
  return {
    id,
    parentId,
    kind,
    name,
    slug,
    description: null,
    icon: null,
    sortOrder,
    isActive: true,
    attributes: [],
  };
}

const rows = [
  row(1, null, "Property", "property", "item", 1),
  row(2, 1, "Houses for rent", "houses-for-rent", "item", 1),
  row(3, 2, "Bedsitter", "bedsitter", "item", 1),
  row(4, 2, "One bedroom", "one-bedroom", "item", 2),
  row(5, 1, "Land", "land", "item", 2),
  row(6, null, "Services", "services", "service", 2),
];

describe("marketplace taxonomy", () => {
  it("builds a sorted nested tree", () => {
    const tree = buildCategoryTree(rows);
    expect(tree.map((node) => node.slug)).toEqual(["property", "services"]);
    expect(tree[0].children.map((node) => node.slug)).toEqual(["houses-for-rent", "land"]);
    expect(tree[0].children[0].children.map((node) => node.slug)).toEqual([
      "bedsitter",
      "one-bedroom",
    ]);
  });

  it("resolves a URL slug path to the matching category", () => {
    expect(findCategoryByPath(rows, ["property", "houses-for-rent", "bedsitter"])?.id).toBe(3);
    expect(findCategoryByPath(rows, ["property", "land"])?.id).toBe(5);
    expect(findCategoryByPath(rows, ["property", "missing"])).toBeNull();
    expect(categoryHref(["property", "houses-for-rent", "bedsitter"])).toBe(
      "/marketplace/category/property/houses-for-rent/bedsitter",
    );
  });

  it("collects a category and all descendants for listing filters", () => {
    expect(descendantCategoryIds(rows, 1)).toEqual([1, 2, 5, 3, 4]);
    expect(descendantCategoryIds(rows, 2)).toEqual([2, 3, 4]);
    expect(categoryPathById(rows, 3).map((item) => item.slug)).toEqual([
      "property",
      "houses-for-rent",
      "bedsitter",
    ]);
  });

  it("labels posting options with their full path and filters by kind", () => {
    const options = categoryOptions(rows, "item");
    expect(options.find((o) => o.id === 3)).toMatchObject({
      label: "Property › Houses for rent › Bedsitter",
      isLeaf: true,
    });
    expect(options.some((o) => o.id === 6)).toBe(false);
  });

  it("treats only live boosts as trending", () => {
    const now = Date.now();
    expect(isTrendingBoosted({ boosted: true })).toBe(true);
    expect(isTrendingBoosted({ boosted: true, boostExpiresAt: new Date(now + 60_000) })).toBe(true);
    expect(isTrendingBoosted({ boosted: true, boostExpiresAt: new Date(now - 60_000) })).toBe(false);
    expect(isTrendingBoosted({ boosted: false, likeCount: 99 })).toBe(false);
  });
});
