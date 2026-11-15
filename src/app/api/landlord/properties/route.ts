import { NextResponse } from "next/server";
import { listMyLandlordProperties } from "@/lib/landlord";

export const dynamic = "force-dynamic";

export async function GET() {
  const result = await listMyLandlordProperties();
  if (!result.ok) return NextResponse.json({ ok: false, error: result.error }, { status: result.status });
  return NextResponse.json({ ok: true, properties: result.properties });
}
