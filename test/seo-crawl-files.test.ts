import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import robots from "../src/app/robots";
import {
  absoluteImageUrl,
  faqJsonLd,
  jsonLdScript,
  pageMetadata,
  privatePageMetadata,
  siteOrigin,
  siteUrl,
} from "../src/lib/seo";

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
    for (const path of ["/", "/stores", "/deals", "/marketplace", "/housing", "/catalogue", "/about-patakaribu"]) {
      expect(src, `sitemap should include ${path}`).toContain(`page("${path}"`);
    }
    for (const segment of [
      "/county/",
      "/zone/",
      "/store/",
      "/reviews",
      "/product/",
      "/services/",
      "/marketplace/",
      "/housing/",
    ]) {
      expect(src, `sitemap should generate ${segment} URLs`).toContain(segment);
    }
    expect(src).toContain('eq(zones.isActive, true)');
    expect(src).toContain('eq(stores.status, "approved")');
    expect(src).toContain('eq(products.isActive, true)');
    expect(src).toContain('eq(listings.isActive, true)');
    expect(src).toContain('eq(housing.status, "verified")');
    expect(src).toContain('eq(marketplaceCategories.isActive, true)');
    expect(src).toContain("categoryHref(");
    expect(src).toContain("siteUrl(path)");
  });

  it("builds canonical, social and indexable metadata for public pages", () => {
    const metadata = pageMetadata({
      title: "Stores in Nairobi",
      description: "Verified stores near you.",
      path: "/stores",
    });

    expect(metadata.alternates?.canonical).toBe("https://patakaribu.co.ke/stores");
    expect(metadata.title).toEqual({ absolute: "Stores in Nairobi · PataKaribu" });
    expect(pageMetadata({
      title: "Local shops, deals and services near you",
      description: "Discover local shops.",
      path: "/",
      brandFirst: true,
    }).title).toEqual({ absolute: "PataKaribu · Local shops, deals and services near you" });
    expect(pageMetadata({
      title: "PataKaribu, the local marketplace for Kenya's neighbourhoods",
      description: "What PataKaribu is.",
      path: "/about-patakaribu",
    }).title).toEqual({ absolute: "PataKaribu, the local marketplace for Kenya's neighbourhoods" });
    expect(metadata.openGraph).toMatchObject({
      title: "Stores in Nairobi · PataKaribu",
      description: "Verified stores near you.",
      url: "https://patakaribu.co.ke/stores",
      siteName: "PataKaribu",
      locale: "en_KE",
      type: "website",
    });
    expect(metadata.twitter).toMatchObject({
      card: "summary_large_image",
      title: "Stores in Nairobi · PataKaribu",
    });
    expect(metadata.robots).toMatchObject({ index: true, follow: true });

    expect(privatePageMetadata("Checkout").robots).toMatchObject({
      index: false,
      follow: false,
    });
  });

  it("makes structured-data images absolute", () => {
    expect(absoluteImageUrl("/img/soap.jpeg")).toBe(
      "https://patakaribu.co.ke/img/soap.jpeg",
    );
    expect(absoluteImageUrl("https://cdn.example.com/soap.jpeg")).toBe(
      "https://cdn.example.com/soap.jpeg",
    );
    expect(absoluteImageUrl(null)).toBeUndefined();
  });

  it("escapes JSON-LD so page content cannot break out of the script tag", () => {
    expect(jsonLdScript({ name: "<script>alert(1)</script>" })).not.toContain("<script>");
    expect(jsonLdScript({ name: "a --> b" })).not.toContain("-->");
  });

  it("builds FAQ structured data from visible questions and answers", () => {
    const value = faqJsonLd([
      { question: "What is PataKaribu?", answer: "A local marketplace." },
    ]);
    expect(value).toMatchObject({
      "@type": "FAQPage",
      mainEntity: [
        {
          "@type": "Question",
          name: "What is PataKaribu?",
          acceptedAnswer: { "@type": "Answer", text: "A local marketplace." },
        },
      ],
    });
  });

  it("wires metadata, structured data, social cards and noindex into routes", () => {
    const layout = read("src/app/layout.tsx");
    expect(layout).toContain("metadataBase: new URL(siteOrigin(");
    expect(layout).toContain('"google-site-verification": "lydGZa2xTHWRoylcxbWqnk_qKxU_8lGV-iFS7IVeKQY"');
    expect(layout).toContain("organizationJsonLd()");
    expect(layout).toContain("websiteJsonLd()");

    for (const file of [
      "src/app/store/[slug]/page.tsx",
      "src/app/store/[slug]/product/[id]/page.tsx",
      "src/app/marketplace/[id]/page.tsx",
      "src/app/services/[id]/page.tsx",
      "src/app/housing/[id]/page.tsx",
    ]) {
      expect(read(file), `${file} should use absolute structured-data images`).toContain(
        "absoluteImageUrl(",
      );
    }

    for (const file of [
      "src/app/page.tsx",
      "src/app/stores/page.tsx",
      "src/app/deals/page.tsx",
      "src/app/marketplace/page.tsx",
      "src/app/marketplace/category/[...slug]/page.tsx",
      "src/app/housing/page.tsx",
      "src/app/catalogue/page.tsx",
      "src/app/about-patakaribu/page.tsx",
      "src/app/store/[slug]/page.tsx",
      "src/app/store/[slug]/product/[id]/page.tsx",
      "src/app/store/[slug]/reviews/page.tsx",
      "src/app/services/[id]/page.tsx",
      "src/app/housing/[id]/page.tsx",
      "src/app/marketplace/[id]/page.tsx",
    ]) {
      expect(read(file), `${file} should define page metadata`).toMatch(/pageMetadata\(/);
    }

    for (const file of [
      "src/app/zone/[slug]/layout.tsx",
      "src/app/county/[code]/layout.tsx",
    ]) {
      const src = read(file);
      expect(src).toContain("generateMetadata");
      expect(src).toContain("pageMetadata(");
    }

    for (const file of [
      "src/app/account/page.tsx",
      "src/app/admin/page.tsx",
      "src/app/checkout/page.tsx",
      "src/app/login/page.tsx",
      "src/app/orders/page.tsx",
      "src/app/rider/page.tsx",
      "src/app/signup/page.tsx",
      "src/app/vendor/page.tsx",
      "src/app/order/[id]/page.tsx",
      "src/app/share/[token]/page.tsx",
      "src/app/wishlist/page.tsx",
      "src/app/search/page.tsx",
    ]) {
      expect(read(file), `${file} should be noindex`).toContain("privatePageMetadata(");
    }

    expect(existsSync("src/app/opengraph-image.tsx")).toBe(true);
    expect(existsSync("src/app/twitter-image.tsx")).toBe(true);
    expect(existsSync("src/components/seo/JsonLd.tsx")).toBe(true);
  });
});
