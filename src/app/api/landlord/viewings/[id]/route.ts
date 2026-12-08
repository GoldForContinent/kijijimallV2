import { bad, fromResult, parseJson } from "@/lib/api";
import { rejectCrossSite } from "@/lib/csrf";
import { getLandlordUser, updateLandlordViewing } from "@/lib/landlord";

export const dynamic = "force-dynamic";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const csrf = rejectCrossSite(req);
  if (csrf) return csrf;

  const { id } = await params;
  const viewingId = Number(id);
  if (!Number.isInteger(viewingId) || viewingId <= 0) return bad("Not found", 404);

  const auth = await getLandlordUser();
  if (!auth.ok) return fromResult(auth);

  const body = await parseJson<{ status?: unknown }>(req);
  if (!body || typeof body.status !== "string") return bad("Choose a status", 400);

  return fromResult(await updateLandlordViewing(auth.user, viewingId, body.status));
}
