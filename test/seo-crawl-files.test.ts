import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import robots from "../src/app/robots";
import { siteOrigin, siteUrl } from "../src/lib/seo";

function read(rel: string): string {
  const file = path.join(process.cwd(), rel);
  expect(existsSync(file), `missing file: ${rel}`).toBe(true);
  return readFileSync(file, "utf8");
}

describe("SEO crawl foundation", () => {
  it("always builds public URLs on the canonical apex origin", () => {
    expect(siteOrigin("https://www.patakaribu.co.ke/checkout")).toBe("https://patakaribu.co.ke");
    expect(siteOrigin("not-a-url")).toBe("https://patakaribu.co.ke");
    expect(siteUrl("/sitemap.xml")).toBe("https://patakaribu.co.ke/sitemap.xml");
    expect(siteUrl("/stores", "https://preview.example.com")).toBe("https://preview.example.com/stores");
  });

  it("advertises the sitemap and blocks private surfaces in robots.txt", () => {
    const config = robots();
    expect(config.sitemap).toBe("https://patakaribu.co.ke/sitemap.xml");
    expect(config.rules).toMatchObject([
      {
        userAgent: "*",
        allow: "/",
      },
    ]);
    const rules = Array.isArray(config.rules) ? config.rules[0] : config.rules;
    const disallowed = typeof rules.disallow === "string" ? [rules.disallow] : rules.disallow ?? [];
    for (const blocked of [
      "/account/",
      "/admin/",
      "/api/",
      "/auth/",
      "/checkout",
      "/housing/*/manage",
      "/login",
      "/order/",
      "/orders",
      "/rider",
      "/share/",
      "/signup",
      "/vendor/",
      "/wishlist",
    ]) {
      expect(disallowed, `robots.txt should block ${blocked}`).toContain(blocked);
    }
  });

  it("generates a cached sitemap with public discovery and live entity URLs", () => {
    const src = read("src/app/sitemap.ts");
    expect(src).toContain('export const revalidate = 3600');
    for (const path of ["/", "/stores", "/deals", "/services", "/marketplace", "/housing", "/catalogue"]) {
      expect(src, `sitemap should include ${path}`).toContain(`page("${path}"`);
    }
    for (const segment of ["/county/", "/zone/", "/store/", "/product/", "/services/", "/marketplace/", "/housing/"]) {
      expect(src, `sitemap should generate ${segment} URLs`).toContain(segment);
    }
    expect(src).toContain('eq(zones.isActive, true)');
    expect(src).toContain('eq(stores.status, "approved")');
    expect(src).toContain('eq(products.isActive, true)');
    expect(src).toContain('eq(listings.isActive, true)');
    expect(src).toContain('eq(housing.status, "verified")');
    expect(src).toContain("siteUrl(path)");
  });
});
