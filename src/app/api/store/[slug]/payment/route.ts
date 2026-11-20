import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { stores } from "@/db/schema";
import { storePaymentDetails } from "@/lib/storePayment";

export const dynamic = "force-dynamic";

/** Public payment destination for a store, used by checkout before an order exists. */
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;
  const [store] = await db.select().from(stores).where(eq(stores.slug, slug)).limit(1);
  if (!store) {
    return NextResponse.json({ ok: false, error: "Store not found" }, { status: 404 });
  }

  return NextResponse.json({
    ok: true,
    payment: storePaymentDetails(store),
  });
}
