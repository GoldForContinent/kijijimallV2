import { NextResponse } from "next/server";
import { rejectCrossSite } from "@/lib/csrf";
import { clientIp, submitHousingListing } from "@/lib/housing";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const csrf = rejectCrossSite(req);
  if (csrf) return csrf;
  let body: Record<string, unknown> = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Bad request" }, { status: 400 });
  }
  const result = await submitHousingListing(body, clientIp(req));
  if (!result.ok) return NextResponse.json({ ok: false, error: result.error }, { status: result.status });
  return NextResponse.json({ ok: true, id: result.id, manageToken: result.manageToken });
}
