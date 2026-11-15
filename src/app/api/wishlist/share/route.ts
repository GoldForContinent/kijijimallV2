import { NextResponse } from "next/server";
import { rejectCrossSite } from "@/lib/csrf";
import { createWishlistShare, deleteMyWishlistShare, listMyWishlistShares } from "@/lib/wishlist";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const csrf = rejectCrossSite(req);
  if (csrf) return csrf;
  let body: { items?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Bad request" }, { status: 400 });
  }
  const result = await createWishlistShare(Array.isArray(body.items) ? body.items : []);
  if (!result.ok) return NextResponse.json({ ok: false, error: result.error }, { status: result.status });
  return NextResponse.json({ ok: true, data: result.data });
}

export async function GET() {
  const result = await listMyWishlistShares();
  return NextResponse.json(result);
}

export async function DELETE(req: Request) {
  const csrf = rejectCrossSite(req);
  if (csrf) return csrf;
  let body: { token?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Bad request" }, { status: 400 });
  }
  const result = await deleteMyWishlistShare(body.token);
  if (!result.ok) return NextResponse.json({ ok: false, error: result.error }, { status: result.status });
  return NextResponse.json({ ok: true });
}
