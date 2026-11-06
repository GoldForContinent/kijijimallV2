import { NextResponse } from "next/server";
import { db } from "@/db";
import { listings } from "@/db/schema";
import { eq, desc } from "drizzle-orm";
import { getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ ok: false, error: "Sign in first" }, { status: 401 });

  const rows = await db
    .select()
    .from(listings)
    .where(eq(listings.sellerUserId, user.id))
    .orderBy(desc(listings.createdAt));

  return NextResponse.json({ ok: true, posts: rows });
}
