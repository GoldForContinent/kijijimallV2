import { db } from "@/db";
import { users } from "@/db/schema";
import { asc } from "drizzle-orm";

async function main() {
  const r = await db.select().from(users).orderBy(asc(users.id));
  for (const u of r) console.log(`${u.id}: ${u.name} | ${u.role} | store=${u.storeId} | ${u.phone}`);
}
main();