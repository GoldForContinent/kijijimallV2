import { NextResponse } from "next/server";
import { db } from "@/db/index";
import { listings } from "@/db/schema/marketplace_housing";
import { zones } from "@/db/schema/zones";
import { and, desc, eq, inArray } from "drizzle-orm";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const countyId = searchParams.get("countyId");

  if (!countyId) {
    return NextResponse.json(
      { error: "countyId parameter required" },
      { status: 400 }
    );
  }

  try {
    const countyIdNum = Number.parseInt(countyId, 10);
    if (!Number.isInteger(countyIdNum)) {
      return NextResponse.json({ error: "Invalid countyId" }, { status: 400 });
    }

    const zoneIds = await db
      .select({ id: zones.id })
      .from(zones)
      .where(eq(zones.county_id, countyIdNum));

    const conditions = [eq(listings.isActive, true)];
    const zoneIdList = zoneIds.map((z) => z.id);
    if (zoneIdList.length > 0) {
      conditions.push(inArray(listings.zoneId, zoneIdList));
    }

    const listingsData = await db
      .select({
        id: listings.id,
        zoneId: listings.zoneId,
        title: listings.title,
        price: listings.price,
        kind: listings.kind,
        sellerName: listings.sellerName,
        isSold: listings.isSold,
        createdAt: listings.createdAt,
      })
      .from(listings)
      .where(and(...conditions))
      .orderBy(desc(listings.createdAt))
      .limit(50);

    return NextResponse.json({ listings: listingsData });
  } catch (error) {
    console.error("Error fetching county listings:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
