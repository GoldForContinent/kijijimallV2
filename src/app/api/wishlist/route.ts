import { rejectCrossSite } from "@/lib/csrf";
import { bad, fromResult, parseJson } from "@/lib/api";
import { getMyWishlist, putMyWishlist } from "@/lib/wishlist";

export const dynamic = "force-dynamic";

export async function GET() {
  return fromResult(await getMyWishlist());
}

export async function PUT(req: Request) {
  const csrf = rejectCrossSite(req);
  if (csrf) return csrf;
  const body = await parseJson<{ items?: unknown }>(req);
  if (!body) return bad("Bad request", 400);
  return fromResult(await putMyWishlist(body.items));
}
