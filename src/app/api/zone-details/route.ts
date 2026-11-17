import { NextResponse } from "next/server";
import { db } from "@/db/index";
import { counties } from "@/db/schema";
import { zones } from "@/db/schema/zones";
import { eq, ilike } from "drizzle-orm";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const slug = searchParams.get("slug");

  if (!slug) {
    return NextResponse.json(
      { error: "Slug parameter required" },
      { status: 400 }
    );
  }

  try {
    // Find zone by slug
    const zone = await db
      .select({ zone: zones, county: counties })
      .from(zones)
      .leftJoin(counties, eq(zones.county_id, counties.id))
      .where(ilike(zones.slug, slug))
      .limit(1);

    if (zone.length === 0) {
      return NextResponse.json(
        { error: "Zone not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      zone: zone[0].zone,
      county: zone[0].county || null,
    });
  } catch (error) {
    console.error("Error fetching zone details:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}