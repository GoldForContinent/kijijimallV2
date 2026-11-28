import type { Metadata } from "next";
import { ilike } from "drizzle-orm";
import { db } from "@/db";
import { counties } from "@/db/schema";
import { pageMetadata, privatePageMetadata } from "@/lib/seo";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ code: string }>;
}): Promise<Metadata> {
  const { code } = await params;
  const [row] = await db
    .select({ name: counties.name })
    .from(counties)
    .where(ilike(counties.code, code))
    .limit(1)
    .$dynamic();

  if (!row) return privatePageMetadata("County not found");

  const countyName = row.name ?? code.toUpperCase();
  return pageMetadata({
    title: `${countyName} county`,
    description: `Find zones, local stores, deals, marketplace posts, services and houses in ${countyName} county on PataKaribu.`,
    path: `/county/${encodeURIComponent(code)}`,
  });
}

export default function CountyLayout({ children }: { children: React.ReactNode }) {
  return children;
}
