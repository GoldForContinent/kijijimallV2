import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

function read(rel: string): string {
  const file = path.join(process.cwd(), rel);
  expect(existsSync(file), `missing file: ${rel}`).toBe(true);
  return readFileSync(file, "utf8");
}

describe("marketplace redesign contracts", () => {
  it("uses an admin-managed category tree everywhere a post is created", () => {
    const postForm = read("src/components/community/Community.tsx");
    const myPosts = read("src/components/account/panels/MyPosts.tsx");
    const api = read("src/app/api/marketplace/categories/route.ts");

    expect(postForm).toContain("/api/marketplace/categories");
    expect(postForm).toContain("categoryId: selected.id");
    expect(postForm).toContain("option.isLeaf");
    expect(myPosts).toContain("<PostForm");
    expect(myPosts).not.toContain("Home &amp; Kitchen");
    expect(api).toContain("getMarketplaceCategories(true)");
    expect(api).toContain("buildCategoryTree");
  });

  it("exposes category CRUD actions through the admin dispatcher", () => {
    const dispatch = read("src/lib/admin/mutations/dispatch.ts");
    const actions = read("src/lib/admin/mutations/marketplace.ts");
    const dashboard = read("src/lib/admin/dashboard.ts");

    for (const action of [
      "marketplaceCategoryAdd",
      "marketplaceCategoryUpdate",
      "marketplaceCategoryToggle",
      "listingBoost",
    ]) {
      expect(dispatch, `dispatcher should register ${action}`).toContain(action);
    }
    expect(actions).toContain("descendantCategoryIds");
    expect(actions).toContain("boostExpiresAt");
    expect(dashboard).toContain("marketplaceCategories: marketplaceCategoryRows.map");
  });

  it("serves arbitrary-depth category paths before leaf listings", () => {
    const route = read("src/app/marketplace/category/[...slug]/page.tsx");
    expect(route).toContain("params: Promise<{ slug: string[] }>");
    expect(route).toContain("findCategoryByPath(categories");
    expect(route).toContain("categoryPathById(categories, category.id)");
    expect(route).toContain("childCategories={children}");
    expect(route).toContain("breadcrumbJsonLd");
  });

  it("supports price, attribute, sort and category filters in the listings API", () => {
    const listings = read("src/lib/listings.ts");
    expect(listings).toContain("attributeFilters");
    expect(listings).toContain('key.startsWith("attr_")');
    expect(listings).toContain("minPrice");
    expect(listings).toContain("maxPrice");
    expect(listings).toContain("price-low");
    expect(listings).toContain("price-high");
    expect(listings).toContain("desc(listings.likeCount)");
    expect(listings).toContain("Choose a more specific category.");
  });

  it("renders compact cards with more columns than the old three-up grid", () => {
    const card = read("src/components/marketplace/MarketplaceListingCard.tsx");
    const home = read("src/components/marketplace/MarketplaceHome.tsx");
    expect(card).toContain("h-36 sm:h-40");
    expect(home).toContain("grid-cols-2 gap-2.5");
    expect(home).toContain("xl:grid-cols-5");
  });

  it("keeps refinement controls on one horizontal rail on small screens", () => {
    const browser = read("src/components/marketplace/CategoryBrowser.tsx");
    const home = read("src/components/marketplace/MarketplaceHome.tsx");
    const ui = read("src/components/ui.tsx");
    const rail = "no-scrollbar -mx-2.5 mt-2 flex gap-2 overflow-x-auto px-2.5 pb-1";

    expect(ui).toContain("export const chipInputCls");
    expect(browser).toContain(rail);
    expect(home).toContain(rail);
    expect(browser).not.toContain('className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4"');
    expect(home).not.toContain('className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5"');
  });

  it("moves Services into the marketplace and puts Stores in the bottom nav", () => {
    const nav = read("src/components/header/BottomNav.tsx");
    const services = read("src/app/services/page.tsx");
    const sitemap = read("src/app/sitemap.ts");

    expect(nav).toContain('label: "Stores", href: "/stores"');
    expect(nav).not.toContain('label: "Services"');
    expect(services).toContain('redirect("/marketplace/category/services")');
    expect(sitemap).toContain("categoryHref(path.map((item) => item.slug))");
  });

  it("keeps saved counts in sync with listing like counts", () => {
    const wishlist = read("src/lib/wishlist.ts");
    expect(wishlist).toContain("syncListingLikes(existing?.items ?? [], capped)");
    expect(wishlist).toContain("likeCount} + 1");
    expect(wishlist).toContain("greatest(0");
  });
});
