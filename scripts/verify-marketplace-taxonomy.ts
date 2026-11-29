import { Pool } from "pg";
import { poolerUrl } from "./db-url.mjs";
import { SUPABASE_POOLER_CA } from "../src/db/supabaseCa";

async function main() {
  const pool = new Pool({
    connectionString: poolerUrl(),
    ssl: { ca: [SUPABASE_POOLER_CA], rejectUnauthorized: true },
    max: 1,
  } as ConstructorParameters<typeof Pool>[0]);
  try {
    const { rows } = await pool.query<{
      slug: string;
      name: string;
      children: number;
    }>(
      `select c.slug, c.name,
        (select count(*)::int from marketplace_categories ch where ch.parent_id = c.id) as children
       from marketplace_categories c
       where c.parent_id is null
       order by c.sort_order`,
    );
    const { rows: counts } = await pool.query<{
      categories: string;
      listings: string;
      categorized: string;
    }>(
      `select
        (select count(*)::text from marketplace_categories) as categories,
        (select count(*)::text from listings) as listings,
        (select count(*)::text from listings where category_id is not null) as categorized`,
    );
    console.log({ categories: rows, backfill: counts[0] });
  } finally {
    await pool.end();
  }
}

main().catch((error: unknown) => {
  console.error("[verify] failed:", (error as Error).message);
  process.exitCode = 1;
});
