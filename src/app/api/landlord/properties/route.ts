import { NextResponse } from "next/server";
import { db } from "@/db";
import { housing, users } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ ok: false, error: "Sign in first" }, { status: 401 });
  if (user.role !== "landlord")
    return NextResponse.json({ ok: false, error: "Landlord account required" }, { status: 403 });

  const rows = await db
    .select({
      id: housing.id,
      title: housing.title,
      description: housing.description,
      image: housing.image,
      rent: housing.rent,
      deposit: housing.deposit,
      bedrooms: housing.bedrooms,
      bathrooms: housing.bathrooms,
      amenities: housing.amenities,
      address: housing.address,
      zoneId: housing.zoneId,
      landlordName: housing.landlordName,
      landlordPhone: housing.landlordPhone,
      status: housing.status,
      manageToken: housing.manageToken,
      createdAt: housing.createdAt,
    })
    .from(housing)
    .where(eq(housing.landlordUserId, user.id))
    .orderBy(desc(housing.createdAt));

  return NextResponse.json({ ok: true, properties: rows });
}
