import { NextResponse } from "next/server";
import { db } from "@/db/index";
import { listings } from "@/db/schema/marketplace_housing";
import { desc, eq } from "drizzle-orm";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const zoneId = searchParams.get("zoneId");

  if (!zoneId) {
    return NextResponse.json(
      { error: "zoneId parameter required" },
      { status: 400 }
    );
  }

  try {
    const zoneIdNum = parseInt(zoneId);

    const listingsData = await db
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
      .where(eq(listings.zoneId, zoneIdNum))
      .orderBy(desc(listings.createdAt));

    return NextResponse.json({ listings: listingsData });
  } catch (error) {
    console.error("Error fetching zone listings:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}