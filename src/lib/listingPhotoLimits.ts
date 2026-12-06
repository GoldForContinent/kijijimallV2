/* Shared limits for marketplace listing photos. Safe to import from client
   components: this module has no server-only dependencies. */

/** How many photos one marketplace post may carry. */
export const MAX_LISTING_PHOTOS = 5;

/* Total decoded bytes across all photos in a single post. Five data URLs are
   sent in one JSON body, so this keeps the request comfortably under Vercel's
   ~4.5 MB function payload limit while leaving room for the JSON envelope. */
export const MAX_LISTING_TOTAL_IMAGE_BYTES = 2_500_000;

/** Average decoded budget the browser aims for while resizing each photo. */
export const LISTING_PHOTO_TARGET_BYTES = 450_000;
