import { NextResponse } from "next/server";
import { db } from "@/db";
import { housing, housingPhotos } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getSessionUser } from "@/lib/session";
import { MAX_HOUSE_PHOTOS } from "@/lib/housingPhotos";
import { rejectCrossSite } from "@/lib/csrf";
import {
  MAX_LISTING_IMAGE_BYTES,
  normaliseImageUrl,
  validateImageDataUrl,
} from "@/lib/imageValidation";
import { uploadListingImage } from "@/lib/supabase/storage";

export const dynamic = "force-dynamic";

interface InputPhoto {
  image?: unknown;
  caption?: unknown;
}

/* Replace a listing's photo tour. The landlord holds a private manage link, so
   the token is the credential; an admin signed in to the console may also edit. */
export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const csrf = rejectCrossSite(req);
  if (csrf) return csrf;
  const { id } = await params;
  const housingId = Number(id);
  if (!Number.isInteger(housingId) || housingId <= 0)
    return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });

  const [house] = await db.select().from(housing).where(eq(housing.id, housingId));
  if (!house) return NextResponse.json({ ok: false, error: "Listing not found" }, { status: 404 });

  let body: Record<string, unknown> = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Bad request" }, { status: 400 });
  }

  const token = String(body.token ?? "").trim();
  const user = await getSessionUser();
  const isAdmin = user?.role === "admin";
  const isLandlord = Boolean(user && house.landlordUserId && user.id === house.landlordUserId);
  const tokenOk = Boolean(house.manageToken && token === house.manageToken);
  if (!isAdmin && !isLandlord && !tokenOk)
    return NextResponse.json(
      { ok: false, error: "This manage link is not valid for this listing." },
      { status: 403 }
    );

  const raw = Array.isArray(body.photos) ? body.photos : [];
  const photos: { image: string; caption: string | null }[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (typeof item !== "object" || item === null) continue;
    const record = item as InputPhoto;
    let image: string | null = null;

    /* A photo picked from the landlord's phone arrives as a data URL. Upload
       the bytes to Storage and store only the public URL. */
    if (typeof record.image === "string" && record.image.startsWith("data:")) {
      const check = validateImageDataUrl(record.image, MAX_LISTING_IMAGE_BYTES);
      if (!check.ok)
        return NextResponse.json({ ok: false, error: check.error }, { status: 400 });
      try {
        image = (await uploadListingImage(record.image)).url;
      } catch {
        return NextResponse.json(
          { ok: false, error: "Could not save one of the photos. Try again." },
          { status: 503 }
        );
      }
    } else {
      image = normaliseImageUrl(record.image);
    }

    if (!image || seen.has(image)) continue;
    const caption =
      typeof record.caption === "string" ? record.caption.trim().slice(0, 80) : "";
    seen.add(image);
    photos.push({ image, caption: caption || null });
  }

  if (raw.length > 0 && photos.length === 0)
    return NextResponse.json(
      { ok: false, error: "Use a valid image link for at least one photo." },
      { status: 400 }
    );
  if (photos.length === 0)
    return NextResponse.json({ ok: false, error: "Keep at least one photo." }, { status: 400 });
  if (photos.length > MAX_HOUSE_PHOTOS)
    return NextResponse.json(
      { ok: false, error: `A listing can have up to ${MAX_HOUSE_PHOTOS} photos.` },
      { status: 400 }
    );

  await db.transaction(async (tx) => {
    await tx.delete(housingPhotos).where(eq(housingPhotos.housingId, housingId));
    await tx.insert(housingPhotos).values(
      photos.map((photo, index) => ({
        housingId,
        image: photo.image,
        caption: photo.caption,
        sortOrder: index,
      }))
    );
    await tx
      .update(housing)
      .set({ image: photos[0].image })
      .where(eq(housing.id, housingId));
  });

  return NextResponse.json({
    ok: true,
    count: photos.length,
    cover: photos[0].image,
    photos,
  });
}
