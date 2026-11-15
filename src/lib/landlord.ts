import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { housing } from "@/db/schema";
import { getSessionUser } from "@/lib/session";

export async function listMyLandlordProperties() {
  const user = await getSessionUser();
  if (!user) return { ok: false as const, status: 401, error: "Sign in first" };
  if (user.role !== "landlord")
    return { ok: false as const, status: 403, error: "Landlord account required" };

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

  return { ok: true as const, properties: rows };
}
