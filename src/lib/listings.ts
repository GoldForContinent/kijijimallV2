import { and, count, desc, eq, gte, ilike, inArray, or, sql, type SQL } from "drizzle-orm";
import { clientIp } from "@/lib/clientIp";
import { db } from "@/db";
import { authEvents, listingPhotos, listings } from "@/db/schema";
import { descendantCategoryIds } from "@/lib/marketplace-taxonomy-core";
import { getMarketplaceCategories } from "@/lib/marketplace-taxonomy";
import { getSessionUser } from "@/lib/session";
import { getActiveZone } from "@/lib/zone";
import {
  MAX_LISTING_IMAGE_BYTES,
  normaliseImageUrl,
  validateImageDataUrl,
} from "@/lib/imageValidation";
import { deleteListingImage, uploadListingImage } from "@/lib/supabase/storage";
import {
  MAX_LISTING_PHOTOS,
  MAX_LISTING_TOTAL_IMAGE_BYTES,
} from "@/lib/listingPhotoLimits";

const LISTING_WINDOW_MS = 60 * 60 * 1000;
const MAX_LISTINGS_PER_IP = 15;

/** Decoded byte length of a base64 image data URL, without decoding it. */
function dataUrlByteLength(value: string): number {
  const comma = value.indexOf(",");
  const payload = comma >= 0 ? value.slice(comma + 1) : "";
  const padding = payload.endsWith("==") ? 2 : payload.endsWith("=") ? 1 : 0;
  return Math.max(0, Math.floor((payload.length * 3) / 4) - padding);
}

export { clientIp };

export type ListingSort = "trending" | "newest" | "price-low" | "price-high";

export interface ListingQuery {
  page: number;
  limit: number;
  zoneId: number;
  kind?: "item" | "service";
  categoryId?: number;
  minPrice?: number;
  maxPrice?: number;
  q?: string;
  condition?: string;
  sort?: ListingSort;
  attributeFilters?: Record<string, string>;
}

type ListingRow = typeof listings.$inferSelect;

async function tooManyListingSubmits(ip: string | null): Promise<boolean> {
  if (!ip) return false;
  const since = new Date(Date.now() - LISTING_WINDOW_MS);
  const [byIp] = await db
    .select({ n: count() })
    .from(authEvents)
    .where(and(eq(authEvents.identifier, `listing:submit:ip:${ip}`), gte(authEvents.createdAt, since)));
  return Number(byIp?.n ?? 0) >= MAX_LISTINGS_PER_IP;
}

async function recordListingSubmit(ip: string | null, userId: number | null) {
  if (!ip) return;
  try {
    await db.insert(authEvents).values({ identifier: `listing:submit:ip:${ip}`, ip, success: true, userId });
  } catch {
    /* best effort */
  }
}

export function serializeListing(r: ListingRow) {
  return {
    id: r.id,
    title: r.title,
    description: r.description,
    price: r.price,
    category: r.category,
    categoryId: r.categoryId,
    condition: r.condition,
    image: r.image,
    sellerName: r.sellerName,
    sellerPhone: r.sellerPhone,
    isNegotiable: r.isNegotiable,
    kind: r.kind,
    rateNote: r.rateNote,
    boosted: r.boosted,
    likeCount: r.likeCount,
    attributes: r.attributes ?? {},
    createdAt: r.createdAt.toISOString(),
  };
}

function numberParam(value: string | null): number | undefined {
  if (value === null || value.trim() === "") return undefined;
  const n = Number(value);
  return Number.isFinite(n) ? n : undefined;
}

function parseSort(value: string | null): ListingSort {
  return value === "newest" || value === "price-low" || value === "price-high"
    ? value
    : "trending";
}

export async function queryListings(query: ListingQuery) {
  const page = Math.max(1, Math.floor(query.page) || 1);
  const limit = Math.min(24, Math.max(1, Math.floor(query.limit) || 12));
  const offset = (page - 1) * limit;
  const kind = query.kind ?? "item";
  const sort = query.sort ?? "trending";

  const filters: SQL[] = [
    eq(listings.isActive, true),
    eq(listings.zoneId, query.zoneId),
    eq(listings.kind, kind),
  ];

  if (query.categoryId && Number.isFinite(query.categoryId)) {
    const allCategories = await getMarketplaceCategories(true);
    const ids = descendantCategoryIds(allCategories, query.categoryId);
    if (ids.length > 0) filters.push(inArray(listings.categoryId, ids));
  }

  if (query.minPrice !== undefined && query.minPrice >= 0) {
    filters.push(sql`${listings.price} >= ${Math.round(query.minPrice)}`);
  }
  if (query.maxPrice !== undefined && query.maxPrice >= 0) {
    filters.push(sql`${listings.price} <= ${Math.round(query.maxPrice)}`);
  }
  const q = query.q?.trim();
  if (q) filters.push(or(ilike(listings.title, `%${q}%`), ilike(listings.description, `%${q}%`))!);
  if (query.condition?.trim()) filters.push(eq(listings.condition, query.condition.trim()));
  for (const [key, value] of Object.entries(query.attributeFilters ?? {})) {
    const cleanKey = key.trim();
    const cleanValue = value.trim();
    if (!cleanKey || !cleanValue) continue;
    filters.push(sql`${listings.attributes} ->> ${cleanKey} = ${cleanValue}`);
  }

  const now = new Date();
  const order: SQL[] =
    sort === "price-low"
      ? [sql`${listings.price} asc`, desc(listings.likeCount), desc(listings.createdAt)]
      : sort === "price-high"
        ? [sql`${listings.price} desc`, desc(listings.likeCount), desc(listings.createdAt)]
        : sort === "newest"
          ? [desc(listings.createdAt)]
          : [
              sql`case when ${listings.boosted} and (${listings.boostExpiresAt} is null or ${listings.boostExpiresAt} > ${now}) then 1 else 0 end desc`,
              desc(listings.likeCount),
              desc(listings.createdAt),
            ];

  const rows = await db
    .select()
    .from(listings)
    .where(and(...filters))
    .orderBy(...order)
    .limit(limit + 1)
    .offset(offset);

  const hasMore = rows.length > limit;
  const pageRows = hasMore ? rows.slice(0, limit) : rows;
  return {
    ok: true as const,
    data: pageRows.map(serializeListing),
    hasMore,
    page,
  };
}

export async function listMarketplace(req: Request) {
  const { searchParams } = new URL(req.url);
  const activeZone = await getActiveZone();
  const rawKind = searchParams.get("kind");
  const categoryId = numberParam(searchParams.get("categoryId"));
  const attributeFilters: Record<string, string> = {};
  for (const [key, value] of searchParams.entries()) {
    if (key.startsWith("attr_") && value.trim()) attributeFilters[key.slice(5)] = value.trim();
  }

  return queryListings({
    page: Number(searchParams.get("page") ?? 1),
    limit: Number(searchParams.get("limit") ?? 12),
    zoneId: Number(searchParams.get("zoneId") ?? activeZone?.id ?? 1),
    kind: rawKind === "service" || rawKind === "item" ? rawKind : undefined,
    categoryId,
    minPrice: numberParam(searchParams.get("minPrice")),
    maxPrice: numberParam(searchParams.get("maxPrice")),
    q: searchParams.get("q") ?? undefined,
    condition: searchParams.get("condition") ?? undefined,
    sort: parseSort(searchParams.get("sort")),
    attributeFilters,
  });
}

export async function getTrendingListings(options: {
  zoneId: number;
  kind?: "item" | "service";
  categoryId?: number;
  limit?: number;
}) {
  const result = await queryListings({
    page: 1,
    limit: options.limit ?? 8,
    zoneId: options.zoneId,
    kind: options.kind ?? "item",
    categoryId: options.categoryId,
    sort: "trending",
  });
  return result.data;
}

export async function createListing(body: Record<string, unknown>, ip: string | null) {
  if (await tooManyListingSubmits(ip)) {
    return { ok: false as const, status: 429, error: "Too many submissions. Please try again later." };
  }

  const user = await getSessionUser();
  const title = String(body.title ?? "").trim();
  const price = Number(body.price);
  const phone = String(body.sellerPhone ?? "").trim();
  const categoryId = Number(body.categoryId);

  if (title.length < 3) return { ok: false as const, status: 400, error: "Title is too short." };
  if (title.length > 80) return { ok: false as const, status: 400, error: "Title is too long (80 chars max)." };
  if (!Number.isFinite(price) || price <= 0 || price > 10_000_000)
    return { ok: false as const, status: 400, error: "Enter a sensible price in KSh." };
  if (phone.replace(/\D/g, "").length < 9)
    return { ok: false as const, status: 400, error: "A valid phone number is required so buyers can reach you." };
  if (!Number.isInteger(categoryId) || categoryId <= 0)
    return { ok: false as const, status: 400, error: "Choose a category for your post." };

  const categories = await getMarketplaceCategories(true);
  const category = categories.find((item) => item.id === categoryId);
  if (!category) return { ok: false as const, status: 400, error: "That category is not available." };
  const hasChildren = categories.some((item) => item.parentId === category.id);
  if (hasChildren)
    return { ok: false as const, status: 400, error: "Choose a more specific category." };

  const allowedAttributes = new Set(category.attributes);
  const rawAttributes =
    body.attributes && typeof body.attributes === "object" && !Array.isArray(body.attributes)
      ? (body.attributes as Record<string, unknown>)
      : {};
  const attributes: Record<string, string> = {};
  for (const [key, value] of Object.entries(rawAttributes)) {
    if (!allowedAttributes.has(key) || typeof value !== "string" || !value.trim()) continue;
    attributes[key] = value.trim().slice(0, 80);
  }

  const activeZone = await getActiveZone();

  /* Photos arrive as browser-resized data URLs in imageDataList. Validate every
     one, cap the count and total bytes, upload them to Supabase Storage and keep
     the first as the card cover. Older callers can still send a single imageData
     or an approved image URL. */
  const rawList = Array.isArray(body.imageDataList)
    ? body.imageDataList.filter(
        (item): item is string => typeof item === "string" && item.trim().length > 0
      )
    : [];
  const legacyData =
    typeof body.imageData === "string" && body.imageData.trim() ? [body.imageData.trim()] : [];
  const dataUrls = rawList.length > 0 ? rawList : legacyData;

  if (dataUrls.length > MAX_LISTING_PHOTOS)
    return {
      ok: false as const,
      status: 400,
      error: `You can add up to ${MAX_LISTING_PHOTOS} photos.`,
    };

  const uploaded: { url: string; path: string }[] = [];
  let image: string | null = null;

  if (dataUrls.length > 0) {
    let totalBytes = 0;
    for (const dataUrl of dataUrls) {
      const check = validateImageDataUrl(dataUrl, MAX_LISTING_IMAGE_BYTES);
      if (!check.ok) return { ok: false as const, status: 400, error: check.error };
      totalBytes += dataUrlByteLength(check.value);
      if (totalBytes > MAX_LISTING_TOTAL_IMAGE_BYTES)
        return {
          ok: false as const,
          status: 400,
          error: "Those photos are too large together. Add fewer or smaller photos.",
        };
    }

    try {
      for (const dataUrl of dataUrls) {
        uploaded.push(await uploadListingImage(dataUrl));
      }
    } catch (error) {
      await Promise.allSettled(uploaded.map((item) => deleteListingImage(item.path)));
      console.error("[marketplace] image upload failed:", (error as Error).message);
      return {
        ok: false as const,
        status: 502,
        error: "Could not save those photos. Please try again.",
      };
    }
    image = uploaded[0].url;
  } else {
    const rawImage = typeof body.image === "string" ? body.image.trim() : "";
    image = rawImage ? normaliseImageUrl(rawImage) : null;
    if (rawImage && !image)
      return { ok: false as const, status: 400, error: "Use a valid image link (an https image or a site photo)." };
  }

  try {
    const row = await db.transaction(async (tx) => {
      const [created] = await tx
        .insert(listings)
        .values({
          title,
          description: String(body.description ?? "").trim().slice(0, 400) || null,
          price: Math.round(price),
          category: category.name,
          categoryId: category.id,
          kind: category.kind,
          condition:
            category.kind === "service" ? "Service" : String(body.condition ?? "Used").slice(0, 20),
          image,
          rateNote:
            category.kind === "service" && typeof body.rateNote === "string"
              ? body.rateNote.slice(0, 120)
              : null,
          zoneId: activeZone?.id ?? 1,
          sellerName: String(body.sellerName ?? "Neighbour").trim().slice(0, 60) || "Neighbour",
          sellerPhone: phone,
          sellerUserId: user?.id ?? null,
          isNegotiable: Boolean(body.isNegotiable),
          // Services are critical: require admin approval before going public.
          // Regular marketplace items go live immediately.
          isActive: category.kind !== "service",
          isSold: false,
          boosted: false,
          likeCount: 0,
          viewCount: 0,
          attributes,
        })
        .returning();

      /* The first upload is the card cover on the listing row; the remaining
         photos power the detail-page gallery. Both writes must land together. */
      if (uploaded.length > 1) {
        await tx.insert(listingPhotos).values(
          uploaded.slice(1).map((photo, index) => ({
            listingId: created.id,
            image: photo.url,
            caption: null,
            sortOrder: index + 1,
          }))
        );
      }

      return created;
    });

    await recordListingSubmit(ip, user?.id ?? null);
    return {
      ok: true as const,
      id: row.id,
      image,
      photos: uploaded.map((photo) => photo.url),
    };
  } catch (error) {
    /* The listing row rolled back, so remove any objects we just uploaded. */
    await Promise.allSettled(uploaded.map((item) => deleteListingImage(item.path)));
    console.error("[marketplace] listing insert failed:", (error as Error).message);
    return { ok: false as const, status: 500, error: "Could not post your item. Please try again." };
  }
}
