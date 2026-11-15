import { NextResponse } from "next/server";
import { rejectCrossSite } from "@/lib/csrf";
import { createMyAddress, listMyAddresses } from "@/lib/addresses";

export const dynamic = "force-dynamic";

export async function GET() {
  const result = await listMyAddresses();
  if (!result.ok) return NextResponse.json({ ok: false, error: result.error }, { status: result.status });
  return NextResponse.json({ ok: true, data: result.data });
}

export async function POST(req: Request) {
  const csrf = rejectCrossSite(req);
  if (csrf) return csrf;
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Bad request" }, { status: 400 });
  }
  const result = await createMyAddress(body);
  if (!result.ok) return NextResponse.json({ ok: false, error: result.error }, { status: result.status });
  return NextResponse.json({ ok: true, data: result.data });
}
