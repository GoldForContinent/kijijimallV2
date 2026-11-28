import { db } from "@/db";
import { privatePageMetadata } from "@/lib/seo";
import { businessTypes, zones } from "@/db/schema";
import { and, asc, eq } from "drizzle-orm";
import { SignupClient } from "@/components/community/SignupClient";

export const dynamic = "force-dynamic";

export const metadata = privatePageMetadata("Create account");

export default async function SignupPage() {
  const [types, zoneRows] = await Promise.all([
    db
      .select()
      .from(businessTypes)
      .where(and(eq(businessTypes.isActive, true)))
      .orderBy(asc(businessTypes.sortOrder)),
    db.select().from(zones).where(eq(zones.isActive, true)).orderBy(asc(zones.id)),
  ]);

  return (
    <SignupClient
      types={types.map((t) => ({
        name: t.name,
        slug: t.slug,
        icon: t.icon,
        flowType: t.flowType,
        group: t.group,
        blurb: t.blurb ?? "",
      }))}
      zones={zoneRows.map((z) => ({ name: z.name, slug: z.slug }))}
    />
  );
}
