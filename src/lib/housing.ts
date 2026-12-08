import { randomUUID } from "node:crypto";
import { clientIp } from "@/lib/clientIp";
import { and, count, eq, gte } from "drizzle-orm";
import { db } from "@/db";
import { authEvents, housing, housingPhotos, zones } from "@/db/schema";
import { MAX_HOUSE_PHOTOS } from "@/lib/housingPhotos";
import { getSessionUser } from "@/lib/session";
import {
  MAX_LISTING_IMAGE_BYTES,
  normaliseImageUrl,
  validateImageDataUrl,
} from "@/lib/imageValidation";
import { uploadListingImage } from "@/lib/supabase/storage";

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
  const listingType = body.listingType === "stay" ? "stay" : "rent";
  const rent = Number(body.rent);
  const nightlyRate = Number(body.nightlyRate);
  const phone = String(body.landlordPhone ?? "").trim();

  if (title.length < 3) return { ok: false as const, status: 400, error: "Give the listing a title." };
  if (listingType === "rent" && (!Number.isFinite(rent) || rent <= 0))
    return { ok: false as const, status: 400, error: "Enter the monthly rent." };
  if (listingType === "stay" && (!Number.isFinite(nightlyRate) || nightlyRate <= 0))
    return { ok: false as const, status: 400, error: "Enter the nightly rate for a short stay." };
  if (phone.replace(/\D/g, "").length < 9)
    return { ok: false as const, status: 400, error: "A valid landlord phone number is required." };

  /* Respect the zone the landlord chose. Falling back to the first active zone
     is only a last resort, never the default. */
  let zone: typeof zones.$inferSelect | undefined;
  const zoneIdNum = Number(body.zoneId);
  if (Number.isInteger(zoneIdNum) && zoneIdNum > 0) {
    [zone] = await db
      .select()
      .from(zones)
      .where(and(eq(zones.id, zoneIdNum), eq(zones.isActive, true)));
  }
  if (!zone && typeof body.zoneSlug === "string" && body.zoneSlug.trim()) {
    [zone] = await db
      .select()
      .from(zones)
      .where(and(eq(zones.slug, body.zoneSlug.trim()), eq(zones.isActive, true)));
  }
  if (!zone) {
    [zone] = await db.select().from(zones).where(eq(zones.isActive, true)).limit(1);
  }

  /* A listing can carry a photo tour; `image` stays as the cover so older
     cards and search results keep working. Link images are validated against
     approved hosts; browser-resized photos are uploaded to Supabase Storage so
     the database never stores a base64 blob. */
  const rawImages = Array.isArray(body.images) ? body.images : [];
  const images: string[] = [];
  for (const raw of rawImages) {
    if (typeof raw !== "string") continue;
    if (raw.startsWith("data:")) {
      const check = validateImageDataUrl(raw, MAX_LISTING_IMAGE_BYTES);
      if (!check.ok) return { ok: false as const, status: 400, error: check.error };
      try {
        const uploaded = await uploadListingImage(raw);
        images.push(uploaded.url);
      } catch {
        return { ok: false as const, status: 503, error: "Could not save that photo. Try again." };
      }
    } else {
      const normalised = normaliseImageUrl(raw);
      if (normalised) images.push(normalised);
    }
    if (images.length >= MAX_HOUSE_PHOTOS) break;
  }
  const uniqueImages = Array.from(new Set(images)).slice(0, MAX_HOUSE_PHOTOS);
  const rawLegacyImage = typeof body.image === "string" ? body.image.trim() : "";
  const legacyImage = rawLegacyImage ? normaliseImageUrl(rawLegacyImage) : null;
  if (rawLegacyImage && !legacyImage)
    return { ok: false as const, status: 400, error: "Use a valid cover photo link." };
  const cover = uniqueImages[0] ?? legacyImage;
  const photos = uniqueImages.length > 0 ? uniqueImages : cover ? [cover] : [];

  const user = await getSessionUser();
  const [row] = await db
    .insert(housing)
    .values({
      title,
      description: String(body.description ?? "").trim().slice(0, 400) || null,
      image: cover,
      listingType,
      rent: listingType === "stay" ? 0 : Math.round(rent),
      nightlyRate: listingType === "stay" ? Math.round(nightlyRate) : null,
      minNights: Math.min(60, Math.max(1, Number(body.minNights) || 1)),
      cleaningFee: Math.max(0, Math.min(100_000, Number(body.cleaningFee) || 0)),
      maxGuests:
        Number(body.maxGuests) > 0
          ? Math.min(30, Math.max(1, Number(body.maxGuests)))
          : null,
      deposit: listingType === "stay" ? 0 : Math.round(Number(body.deposit) || rent * 2),
      bedrooms: Math.min(8, Math.max(1, Number(body.bedrooms) || 1)),
      bathrooms: Math.min(8, Math.max(1, Number(body.bathrooms) || 1)),
      amenities: Array.isArray(body.amenities) ? (body.amenities as string[]).slice(0, 12) : [],
      address: String(body.address ?? "").trim().slice(0, 120) || "Rafiki zone",
      zoneId: zone?.id ?? 1,
      landlordName: String(body.landlordName ?? "Landlord").trim().slice(0, 60) || "Landlord",
      landlordPhone: phone,
      status: "pending",
      isActive: true,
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
