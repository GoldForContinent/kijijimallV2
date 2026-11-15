import { NextResponse } from "next/server";
import { rejectCrossSite } from "@/lib/csrf";
import { clientIp, createListing, listMarketplace } from "@/lib/listings";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const result = await listMarketplace(req);
  return NextResponse.json(result);
}

export async function POST(req: Request) {
  const csrf = rejectCrossSite(req);
  if (csrf) return csrf;
  let body: Record<string, unknown> = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Bad request" }, { status: 400 });
  }
  const result = await createListing(body, clientIp(req));
  if (!result.ok) return NextResponse.json({ ok: false, error: result.error }, { status: result.status });
  return NextResponse.json({ ok: true, id: result.id });
}
