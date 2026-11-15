import { rejectCrossSite } from "@/lib/csrf";
import { bad, fromResult, parseJson } from "@/lib/api";
import { createWishlistShare, deleteMyWishlistShare, listMyWishlistShares } from "@/lib/wishlist";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const csrf = rejectCrossSite(req);
  if (csrf) return csrf;
  const body = await parseJson<{ items?: unknown }>(req);
  if (!body) return bad("Bad request", 400);
  return fromResult(await createWishlistShare(Array.isArray(body.items) ? body.items : []));
}

export async function GET() {
  return fromResult(await listMyWishlistShares());
}

export async function DELETE(req: Request) {
  const csrf = rejectCrossSite(req);
  if (csrf) return csrf;
  const body = await parseJson<{ token?: string }>(req);
  if (!body) return bad("Bad request", 400);
  return fromResult(await deleteMyWishlistShare(body.token));
}
