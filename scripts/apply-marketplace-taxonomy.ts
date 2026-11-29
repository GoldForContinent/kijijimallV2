import { readFileSync } from "node:fs";
import path from "node:path";
import { Pool } from "pg";
import { poolerUrl } from "./db-url.mjs";
import { SUPABASE_POOLER_CA } from "../src/db/supabaseCa";

async function main() {
  const file = path.join(process.cwd(), "supabase/migrations/0025_marketplace_taxonomy.sql");
  const sql = readFileSync(file, "utf8");
  const pool = new Pool({
    connectionString: poolerUrl(),
    ssl: { ca: [SUPABASE_POOLER_CA], rejectUnauthorized: true },
    max: 1,
    connectionTimeoutMillis: 30_000,
  } as ConstructorParameters<typeof Pool>[0]);

  try {
    await pool.query(sql);
    const { rows } = await pool.query<{ count: string }>(
      "select count(*)::text as count from marketplace_categories",
    );
    console.log(`Applied marketplace taxonomy migration (${rows[0]?.count ?? "0"} categories).`);
  } finally {
    await pool.end();
  }
}

main().catch((error: unknown) => {
  console.error("[migration] failed:", (error as Error).message);
  process.exitCode = 1;
});
