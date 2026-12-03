import { randomUUID } from "node:crypto";
import { clientIp } from "@/lib/clientIp";
import { and, count, eq, gte } from "drizzle-orm";
import { db } from "@/db";
import { authEvents, housing, housingPhotos, zones } from "@/db/schema";
import { MAX_HOUSE_PHOTOS } from "@/lib/housingPhotos";
import { getSessionUser } from "@/lib/session";
import { normaliseImageUrl } from "@/lib/imageValidation";

const PUBLIC_SUBMIT_WINDOW_MS = 60 * 60 * 1000;
const MAX_HOUSING_SUBMITS_PER_IP = 10;

export { clientIp };

async function tooManyHousingSubmits(ip: string | null): Promise<boolean> {
  if (!ip) return false;
  const since = new Date(Date.now() - PUBLIC_SUBMIT_WINDOW_MS);
  const [byIp] = await db
    .select({ n: count() })
    .from(authEvents)
    .where(and(eq(authEvents.identifier, `housing:submit:ip:${ip}`), gte(authEvents.createdAt, since)));
  return Number(byIp?.n ?? 0) >= MAX_HOUSING_SUBMITS_PER_IP;
}

async function recordHousingSubmit(ip: string | null) {
  if (!ip) return;
  try {
    await db.insert(authEvents).values({ identifier: `housing:submit:ip:${ip}`, ip, success: true, userId: null });
  } catch {
    /* best effort */
  }
}

export async function submitHousingListing(body: Record<string, unknown>, ip: string | null) {
  if (await tooManyHousingSubmits(ip)) {
    return { ok: false as const, status: 429, error: "Too many submissions. Please try again later." };
  }

  const title = String(body.title ?? "").trim();
  const rent = Number(body.rent);
  const phone = String(body.landlordPhone ?? "").trim();

  if (title.length < 3) return { ok: false as const, status: 400, error: "Give the listing a title." };
  if (!Number.isFinite(rent) || rent <= 0) return { ok: false as const, status: 400, error: "Enter the monthly rent." };
  if (phone.replace(/\D/g, "").length < 9)
    return { ok: false as const, status: 400, error: "A valid landlord phone number is required." };

  const [zone] = await db.select().from(zones).where(eq(zones.isActive, true)).limit(1);

  /* A listing can carry a photo tour; `image` stays as the cover so older
     cards and search results keep working. Only approved image hosts are
     stored, so a listing cannot become a tracking pixel. */
  const rawImages = Array.isArray(body.images) ? body.images : [];
  const images = Array.from(
    new Set(
      rawImages
        .map((x) => normaliseImageUrl(x))
        .filter((x): x is string => Boolean(x))
    )
  ).slice(0, MAX_HOUSE_PHOTOS);
  const rawLegacyImage = typeof body.image === "string" ? body.image.trim() : "";
  const legacyImage = rawLegacyImage ? normaliseImageUrl(rawLegacyImage) : null;
  if (rawLegacyImage && !legacyImage)
    return { ok: false as const, status: 400, error: "Use a valid cover photo link." };
  const cover = images[0] ?? legacyImage;
  const photos = images.length > 0 ? images : cover ? [cover] : [];

  const user = await getSessionUser();
  const [row] = await db
    .insert(housing)
    .values({
      title,
      description: String(body.description ?? "").trim().slice(0, 400) || null,
      image: cover,
      rent: Math.round(rent),
      deposit: Math.round(Number(body.deposit) || rent * 2),
      bedrooms: Math.min(8, Math.max(1, Number(body.bedrooms) || 1)),
      bathrooms: Math.min(8, Math.max(1, Number(body.bathrooms) || 1)),
      amenities: Array.isArray(body.amenities) ? (body.amenities as string[]).slice(0, 12) : [],
      address: String(body.address ?? "").trim().slice(0, 120) || "Rafiki zone",
      zoneId: zone?.id ?? 1,
      landlordName: String(body.landlordName ?? "Landlord").trim().slice(0, 60) || "Landlord",
      landlordPhone: phone,
      status: "pending",
      manageToken: randomUUID().replace(/-/g, ""),
      landlordUserId: user?.id ?? null,
    })
    .returning();

  if (photos.length > 0) {
    await db.insert(housingPhotos).values(
      photos.map((image, i) => ({
        housingId: row.id,
        image,
        sortOrder: i,
      }))
    );
  }

  await recordHousingSubmit(ip);
  return { ok: true as const, id: row.id, manageToken: row.manageToken };
}
