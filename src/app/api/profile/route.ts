import { rejectCrossSite } from "@/lib/csrf";
import { bad, fromResult, parseJson } from "@/lib/api";
import { getMyProfile, updateMyProfile } from "@/lib/profile";

export const dynamic = "force-dynamic";

export async function GET() {
  return fromResult(await getMyProfile());
}

export async function PATCH(req: Request) {
  const csrf = rejectCrossSite(req);
  if (csrf) return csrf;
  const body = await parseJson<Record<string, unknown>>(req);
  if (!body) return bad("Bad request", 400);
  return fromResult(await updateMyProfile(body));
}
