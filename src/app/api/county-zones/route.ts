import { NextResponse } from "next/server";
import { db } from "@/db/index";
import { zones } from "@/db/schema/zones";
import { asc, eq } from "drizzle-orm";

/** Zones linked to a county, used by the public county page. */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const countyId = searchParams.get("countyId");
  if (!countyId) {
    return NextResponse.json({ error: "countyId parameter required" }, { status: 400 });
  }
  const id = Number.parseInt(countyId, 10);
  if (!Number.isInteger(id)) {
    return NextResponse.json({ error: "Invalid countyId" }, { status: 400 });
  }

  try {
    const rows = await db
      .select({
        id: zones.id,
        name: zones.name,
        slug: zones.slug,
        countyId: zones.county_id,
      })
      .from(zones)
      .where(eq(zones.county_id, id))
      .orderBy(asc(zones.id));

    return NextResponse.json({ zones: rows });
  } catch (error) {
    console.error("Error fetching county zones:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
