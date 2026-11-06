import { db } from "@/db";
import { users, stores } from "@/db/schema";
import { asc, eq } from "drizzle-orm";
import { LoginClient } from "@/components/community/LoginClient";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const rows = await db.select().from(users).orderBy(asc(users.id)).$dynamic();
  /* each vendor demo button should name the trade it opens */
  const vendorStores = new Map<number, string>();
  for (const u of rows) {
    if (u.role !== "vendor" || !u.storeId) continue;
    const [s] = await db.select().from(stores).where(eq(stores.id, u.storeId));
    if (s) vendorStores.set(u.id, s.name);
  }
  return (
    <LoginClient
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