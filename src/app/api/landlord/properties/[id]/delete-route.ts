import { bad, fromResult } from "@/lib/api";
import { rejectCrossSite } from "@/lib/csrf";
import { deleteLandlordProperty, getLandlordUser } from "@/lib/landlord";

export const dynamic = "force-dynamic";

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const csrf = rejectCrossSite(req);
  if (csrf) return csrf;

  const { id } = await params;
  const housingId = Number(id);
  if (!Number.isInteger(housingId) || housingId <= 0) return bad("Not found", 404);

  const auth = await getLandlordUser();
  if (!auth.ok) return fromResult(auth);

  return fromResult(await deleteLandlordProperty(auth.user, housingId));
}
