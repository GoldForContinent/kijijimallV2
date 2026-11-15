import { NextResponse } from "next/server";
import { rejectCrossSite } from "@/lib/csrf";
import { getMyProfile, updateMyProfile } from "@/lib/profile";

export const dynamic = "force-dynamic";

export async function GET() {
  const result = await getMyProfile();
  if (!result.ok) return NextResponse.json({ ok: false, error: result.error }, { status: result.status });
  return NextResponse.json({ ok: true, data: result.data });
}

export async function PATCH(req: Request) {
  const csrf = rejectCrossSite(req);
  if (csrf) return csrf;
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Bad request" }, { status: 400 });
  }
  const result = await updateMyProfile(body);
  if (!result.ok) return NextResponse.json({ ok: false, error: result.error }, { status: result.status });
  return NextResponse.json({ ok: true, data: result.data });
}
