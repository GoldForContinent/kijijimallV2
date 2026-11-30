import { db } from "@/db";
import { privatePageMetadata } from "@/lib/seo";
import { users, stores } from "@/db/schema";
import { and, asc, eq, ne } from "drizzle-orm";
import { LoginClient } from "@/components/community/LoginClient";
import { getPendingMfaUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export const metadata = privatePageMetadata("Sign in");

/* The demo account list is opt-in (DEMO_LOGIN=true) and never includes an
   admin — the production login page must not advertise who exists, let alone
   offer a one-click admin session. */
const demoLoginEnabled = process.env.DEMO_LOGIN === "true";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string | string[]; reset?: string | string[] }>;
}) {
  const query = await searchParams;
  const pendingMfa = await getPendingMfaUser();
  const rows = demoLoginEnabled
    ? await db
        .select()
        .from(users)
        .where(and(ne(users.role, "admin"), ne(users.role, "landlord")))
        .orderBy(asc(users.id))
        .$dynamic()
    : [];

  /* each vendor demo button should name the trade it opens */
  const vendorStores = new Map<number, string>();
  for (const u of rows) {
    if (u.role !== "vendor" || !u.storeId) continue;
    const [s] = await db.select().from(stores).where(eq(stores.id, u.storeId));
    if (s) vendorStores.set(u.id, s.name);
  }
  return (
    <LoginClient
      initialError={
        query.error === "verification-failed"
          ? "That link did not work. Ask for a new verification email and try again."
          : null
      }
      initialNotice={
        query.reset === "1"
          ? "Your password was updated. Sign in with the new one."
          : null
      }
      mfaPending={pendingMfa}
      accounts={rows.map((u) => ({
        id: u.id,
        name: u.name,
        phone: u.phone,
        role: u.role,
        storeName: vendorStores.get(u.id),
      }))}
    />
  );
}
