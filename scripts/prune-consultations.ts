import { Pool } from "pg";
import { poolerUrl } from "./db-url.mjs";
import { SUPABASE_POOLER_CA } from "../src/db/supabaseCa";
import {
  CONSULTATION_RETENTION_DAYS,
  PRESCRIPTION_IMAGE_RETENTION_DAYS,
} from "../src/lib/consultations/policy";

/* Manual / scheduled version of the in-app pharmacy retention sweep. Run it
   from a Vercel Cron job or locally with `npm run db:prune:consultations`. */

async function main() {
  const pool = new Pool({
    connectionString: poolerUrl(),
    ssl: { ca: [SUPABASE_POOLER_CA], rejectUnauthorized: true },
    max: 1,
    connectionTimeoutMillis: 30_000,
  } as ConstructorParameters<typeof Pool>[0]);

  try {
    const cleared = await pool.query(
      `update consultations
          set prescription_image = null,
              symptoms = null
        where (prescription_image is not null or symptoms is not null)
          and created_at < now() - ($1 || ' days')::interval`,
      [String(PRESCRIPTION_IMAGE_RETENTION_DAYS)]
    );

    const removed = await pool.query(
      `delete from consultations
        where created_at < now() - ($1 || ' days')::interval
          and order_id is null
          and status in ('approved', 'rejected', 'dispensed')`,
      [String(CONSULTATION_RETENTION_DAYS)]
    );

    console.log(
      `Pruned consultations: cleared health data on ${cleared.rowCount ?? 0} row(s), ` +
        `removed ${removed.rowCount ?? 0} completed record(s).`
    );
  } finally {
    await pool.end();
  }
}

main().catch((error: unknown) => {
  console.error("[privacy] consultation prune failed:", (error as Error).message);
  process.exitCode = 1;
});
