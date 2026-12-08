import { redirect } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { zones } from "@/db/schema";
import { getSessionUser } from "@/lib/session";
import { listMyLandlordProperties, listMyLandlordViewings } from "@/lib/landlord";
import { LandlordClient, type LandlordProperty, type LandlordViewing } from "@/components/landlord/LandlordClient";
import { privatePageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata = privatePageMetadata("Landlord console");

export default async function LandlordPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const user = await getSessionUser();
  if (!user) redirect("/login?next=/landlord");
  if (user.role !== "landlord" && user.role !== "admin") redirect("/account");

  const { tab } = await searchParams;

  const [propertiesResult, viewingsResult, zoneRows] = await Promise.all([
    listMyLandlordProperties(),
    listMyLandlordViewings(),
    db.select({ id: zones.id, name: zones.name }).from(zones).where(eq(zones.isActive, true)).orderBy(asc(zones.name)),
  ]);

  if (!propertiesResult.ok || !viewingsResult.ok) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <h1 className="font-display text-xl font-extrabold">Landlord console unavailable</h1>
        <p className="mt-2 text-sm text-quiet">
          Sign in with a landlord or host account to manage your properties.
        </p>
      </div>
    );
  }

  return (
    <LandlordClient
      initialProperties={propertiesResult.properties as LandlordProperty[]}
      initialViewings={viewingsResult.viewings as LandlordViewing[]}
      zones={zoneRows}
      userName={user.name}
      userPhone={user.phone}
      initialTab={tab === "viewings" ? "viewings" : "properties"}
    />
  );
}
