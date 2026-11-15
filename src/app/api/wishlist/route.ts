import { NextResponse } from "next/server";
import { rejectCrossSite } from "@/lib/csrf";
import { getMyWishlist, putMyWishlist } from "@/lib/wishlist";

export const dynamic = "force-dynamic";

export async function GET() {
  const result = await getMyWishlist();
  return NextResponse.json(result);
}

export async function PUT(req: Request) {
  const csrf = rejectCrossSite(req);
  if (csrf) return csrf;
  let body: { items?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Bad request" }, { status: 400 });
  }
  const result = await putMyWishlist(body.items);
  if (!result.ok) return NextResponse.json({ ok: false, error: result.error }, { status: result.status });
  return NextResponse.json(result);
}
