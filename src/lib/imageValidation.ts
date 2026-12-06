/* ==========================================================================
   Shared validation for user-supplied images.

   Two jobs:
   1. Image links must point at the same hosts next/image is configured for
      (site-local files, Supabase Storage or Unsplash). That stops a poster
      from injecting a third-party tracking URL or a javascript:/data: source
      that every visitor would fetch.
   2. Uploaded data-URLs must be a real PNG, JPEG or WebP. The old check only
      looked at the "data:image" prefix, which accepted any payload; this
      verifies the magic bytes and the decoded size before it reaches the DB.
   ========================================================================== */

const MAX_IMAGE_URL_LENGTH = 2048;

/** Hosts already allowed by next.config.ts images.remotePatterns. */
const ALLOWED_REMOTE_HOSTS = ["supabase.co", "supabase.in", "images.unsplash.com"] as const;

/** A prescription photo from the pharmacy form. Keep in step with the client. */
export const MAX_IMAGE_DATA_BYTES = 700_000;

/** A marketplace post photo after the browser has resized it. */
export const MAX_LISTING_IMAGE_BYTES = 1_500_000;

function hostAllowed(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return ALLOWED_REMOTE_HOSTS.some(
    (allowed) => host === allowed || host.endsWith(`.${allowed}`)
  );
}

/**
 * Accept a site-local path ("/img/x.jpg") or an https URL on an approved host.
 * Returns the normalised URL, or null when the value is not safe to store.
 */
export function normaliseImageUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const raw = value.trim();
  if (!raw || raw.length > MAX_IMAGE_URL_LENGTH) return null;

  if (raw.startsWith("/")) {
    /* "//host" is protocol-relative and "\" is normalised to "/" by browsers. */
    if (raw.startsWith("//") || raw.includes("\\")) return null;
    return raw;
  }

  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return null;
  }

  if (parsed.protocol !== "https:") return null;
  if (parsed.username || parsed.password) return null;
  if (!hostAllowed(parsed.hostname)) return null;
  return parsed.toString();
}

export type ImageDataCheck =
  | { ok: true; value: string }
  | { ok: false; error: string };

const DATA_URL_PATTERN = /^data:(image\/(?:png|jpe?g|webp));base64,([A-Za-z0-9+/]+={0,2})$/;

function magicMatches(mime: string, head: Buffer): boolean {
  if (mime === "image/png") {
    return (
      head.length >= 8 &&
      head[0] === 0x89 &&
      head[1] === 0x50 &&
      head[2] === 0x4e &&
      head[3] === 0x47 &&
      head[4] === 0x0d &&
      head[5] === 0x0a &&
      head[6] === 0x1a &&
      head[7] === 0x0a
    );
  }
  if (mime === "image/jpeg" || mime === "image/jpg") {
    return head.length >= 3 && head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
  }
  if (mime === "image/webp") {
    return (
      head.length >= 12 &&
      head.toString("ascii", 0, 4) === "RIFF" &&
      head.toString("ascii", 8, 12) === "WEBP"
    );
  }
  return false;
}

/**
 * Validate a base64 image data-URL. Returns a friendly error message so the
 * route can pass it straight to the customer.
 */
export function validateImageDataUrl(
  value: unknown,
  maxBytes = MAX_IMAGE_DATA_BYTES
): ImageDataCheck {
  if (typeof value !== "string" || !value) {
    return { ok: false, error: "Choose a photo to upload." };
  }

  const match = DATA_URL_PATTERN.exec(value);
  if (!match) {
    return { ok: false, error: "Use a JPG, PNG or WebP photo." };
  }

  const [, mime, payload] = match;
  const padding = payload.endsWith("==") ? 2 : payload.endsWith("=") ? 1 : 0;
  const decodedBytes = Math.floor((payload.length * 3) / 4) - padding;
  if (!Number.isFinite(decodedBytes) || decodedBytes <= 0) {
    return { ok: false, error: "That image is empty. Try another photo." };
  }
  if (decodedBytes > maxBytes) {
    return {
      ok: false,
      error: `That image is too large. Keep it under ${Math.round(maxBytes / 1000)}KB.`,
    };
  }

  const head = Buffer.from(payload.slice(0, 32), "base64");
  if (!magicMatches(mime, head)) {
    return { ok: false, error: "That file is not a real JPG, PNG or WebP image." };
  }

  return { ok: true, value };
}
