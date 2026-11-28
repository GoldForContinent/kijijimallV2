import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/seo";

export const revalidate = 3600;

/* Account, dashboard and transaction URLs carry user data or thin results.
   Public storefront, discovery and listing pages stay crawlable. */
const PRIVATE_PATHS = [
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
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: PRIVATE_PATHS,
      },
    ],
    sitemap: siteUrl("/sitemap.xml"),
  };
}
