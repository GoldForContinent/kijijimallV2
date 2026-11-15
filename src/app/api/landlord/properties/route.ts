import { fromResult } from "@/lib/api";
import { listMyLandlordProperties } from "@/lib/landlord";

export const dynamic = "force-dynamic";

export async function GET() {
  return fromResult(await listMyLandlordProperties());
}
