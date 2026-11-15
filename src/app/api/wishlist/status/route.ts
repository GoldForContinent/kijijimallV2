import { rejectCrossSite } from "@/lib/csrf";
import { bad, fromResult, parseJson } from "@/lib/api";
import { resolveWishlistStatus } from "@/lib/wishlist";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const csrf = rejectCrossSite(req);
  if (csrf) return csrf;
  const body = await parseJson<{ items?: unknown }>(req);
  if (!body) return bad("Bad request", 400);
  return fromResult(await resolveWishlistStatus(body.items));
}
