import { NextResponse } from "next/server";
import { db } from "@/db/index";
import { counties } from "@/db/schema";
import { eq, ilike } from "drizzle-orm";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");

  if (!code) {
    return NextResponse.json(
      { error: "County code parameter required" },
      { status: 400 }
    );
  }

  try {
    // Find county by code
    const county = await db
      .select({ county: counties })
      .from(counties)
      .where(ilike(counties.code, code))
      .limit(1);

    if (county.length === 0) {
      return NextResponse.json(
        { error: "County not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      county: county[0].county,
    });
  } catch (error) {
    console.error("Error fetching county details:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}