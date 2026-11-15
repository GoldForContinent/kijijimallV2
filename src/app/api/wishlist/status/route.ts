import { NextResponse } from "next/server";
import { rejectCrossSite } from "@/lib/csrf";
import { resolveWishlistStatus } from "@/lib/wishlist";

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
  const result = await resolveWishlistStatus(body.items);
  return NextResponse.json(result);
}
