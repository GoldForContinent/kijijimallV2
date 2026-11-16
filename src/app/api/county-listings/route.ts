import { NextResponse } from "next/server";
import { db } from "@/db/index";
import { listings } from "@/db/schema/marketplace_housing";
import { zones } from "@/db/schema/zones";
import { eq, gte, lte } from "drizzle-orm";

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
    const countyIdNum = parseInt(countyId);

    // Get zones for this county, then fetch listings for each zone
    const zoneIds = await db
      .select({ id: zones.id })
      .from(zones)
      .where(eq(zones.countyId, countyIdNum));

    const zoneIdList = zoneIds.map((z) => z.id);

    let query = db
      .select({
        id: listings.id,
        title: listings.title,
        price: listings.price,
        kind: listings.kind,
        sellerName: listings.sellerName,
        isSold: listings.isSold,
        createdAt: listings.createdAt,
      })
      .from(listings)
      .where(eq(listings.isActive, true));

    // Filter by zoneIds if any zones exist for this county
    if (zoneIdList.length > 0) {
      query = query.where(inArray(listings.zoneId, zoneIdList));
    } else {
      // If no zones linked to county, fetch all active listings
      // This maintains backward compatibility
    }

    const listingsData = await query
      .orderBy(listings.createdAt.desc)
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