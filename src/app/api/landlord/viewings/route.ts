import { fromResult } from "@/lib/api";
import { listMyLandlordViewings } from "@/lib/landlord";

export const dynamic = "force-dynamic";

export async function GET() {
  return fromResult(await listMyLandlordViewings());
}
