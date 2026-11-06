import { db } from "@/db";
import { stores, businessTypes } from "@/db/schema";
import { eq } from "drizzle-orm";

async function main() {
  const ids = [1, 2, 4, 5, 7];
  for (const id of ids) {
    const [s] = await db.select().from(stores).where(eq(stores.id, id));
    const [bt] = await db.select().from(businessTypes).where(eq(businessTypes.id, s.businessTypeId));
    console.log(`store ${id}: ${s.name} | type=${bt.name} | flow=${bt.flowType} | group=${bt.group}`);
  }
}
main();