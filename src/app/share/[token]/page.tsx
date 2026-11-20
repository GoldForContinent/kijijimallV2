import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { wishlistShares } from "@/db/schema";
import { eq } from "drizzle-orm";
import { ShareClient } from "@/components/wishlist/ShareClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Shared item — PataKaribu",
  description: "A friend shared a saved item with you on PataKaribu.",
};

export default async function SharePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const [row] = await db.select().from(wishlistShares).where(eq(wishlistShares.token, token));
  if (!row) notFound();

  return <ShareClient items={(row.items as never[]) ?? []} />;
}
