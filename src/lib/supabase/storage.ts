import "server-only";
import { randomUUID } from "node:crypto";
import { createSupabaseAdminClient } from "./server";

/* Public bucket used by the marketplace post form. It already exists in the
   Supabase project, so uploading here makes the photo available to next/image
   through the approved *.supabase.co host. */
const LISTING_IMAGE_BUCKET = "product-images";

const EXTENSION_BY_MIME: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

function parseImageDataUrl(dataUrl: string) {
  const match = /^data:(image\/(?:png|jpe?g|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(dataUrl);
  if (!match) throw new Error("Invalid image data");
  const mime = match[1] === "image/jpg" ? "image/jpeg" : match[1];
  return { mime, bytes: Buffer.from(match[2], "base64") };
}

export interface UploadedListingImage {
  url: string;
  path: string;
}

/** Store a validated marketplace image and return its public URL. */
export async function uploadListingImage(dataUrl: string): Promise<UploadedListingImage> {
  const { mime, bytes } = parseImageDataUrl(dataUrl);
  const extension = EXTENSION_BY_MIME[mime];
  if (!extension) throw new Error("Unsupported image type");

  const day = new Date().toISOString().slice(0, 10);
  const path = `listings/${day}/${randomUUID()}.${extension}`;
  const supabase = createSupabaseAdminClient();
  const { error } = await supabase.storage.from(LISTING_IMAGE_BUCKET).upload(path, bytes, {
    contentType: mime,
    cacheControl: "31536000",
    upsert: false,
  });
  if (error) throw new Error(error.message);

  const { data } = supabase.storage.from(LISTING_IMAGE_BUCKET).getPublicUrl(path);
  return { url: data.publicUrl, path };
}

/** Remove a just-uploaded image when the database insert fails. */
export async function deleteListingImage(path: string): Promise<void> {
  const supabase = createSupabaseAdminClient();
  const { error } = await supabase.storage.from(LISTING_IMAGE_BUCKET).remove([path]);
  if (error) throw new Error(error.message);
}
