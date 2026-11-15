import { rejectCrossSite } from "@/lib/csrf";
import { bad, fromResult, parseJson } from "@/lib/api";
import { clientIp, createListing, listMarketplace } from "@/lib/listings";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  return fromResult(await listMarketplace(req));
}

export async function POST(req: Request) {
  const csrf = rejectCrossSite(req);
  if (csrf) return csrf;
  const body = await parseJson<Record<string, unknown>>(req);
  if (!body) return bad("Bad request", 400);
  return fromResult(await createListing(body, clientIp(req)));
}
