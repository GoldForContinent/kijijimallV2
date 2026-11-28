import { notFound } from "next/navigation";
import { db } from "@/db";
import { wishlistShares } from "@/db/schema";
import { eq } from "drizzle-orm";
import { ShareClient } from "@/components/wishlist/ShareClient";
import { privatePageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata = privatePageMetadata("Shared items");

export default async function SharePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const [row] = await db.select().from(wishlistShares).where(eq(wishlistShares.token, token));
  if (!row) notFound();

  return <ShareClient items={(row.items as never[]) ?? []} />;
}
