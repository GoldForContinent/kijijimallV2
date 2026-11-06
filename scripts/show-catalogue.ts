/* Prints the catalogue as the database holds it, grouped, with the flow each
   type maps to. Handy for checking the "listing" group rules.
   Run with:  npx tsx scripts/show-catalogue.ts                              */

import { db } from "@/db";
import { businessTypes } from "@/db/schema";
import { asc, eq } from "drizzle-orm";
import { GROUPS, STORE_FLOWS } from "@/lib/catalogue";

async function main() {
  const rows = await db
    .select()
    .from(businessTypes)
    .where(eq(businessTypes.isActive, true))
    .orderBy(asc(businessTypes.sortOrder));

  for (const g of GROUPS) {
    const items = rows.filter((r) => r.group === g.key);
    console.log(`\n${g.label.toUpperCase()}  (${items.length})`);
    for (const t of items) {
      const mark = STORE_FLOWS.includes(t.flowType as never) ? "storefront" : "listing-only";
      console.log(`   ${t.name.padEnd(26)} ${String(t.flowType).padEnd(9)} ${mark}`);
    }
  }

  console.log(`\ntotal enabled types: ${rows.length}`);
}

main().then(() => process.exit(0));
