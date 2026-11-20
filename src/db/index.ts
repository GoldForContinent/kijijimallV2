import "server-only";
import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { rootCertificates } from "node:tls";
import { readFileSync } from "node:fs";
import path from "node:path";
import { SUPABASE_POOLER_CA } from "./supabaseCa";

/* ==========================================================================
   Postgres (Supabase) connection — pooled, serverless-safe.

   In production (Vercel) DATABASE_URL is the pooler URL
   (aws-0-REGION.pooler.supabase.com:6543). Locally we build it from
   .env.local via scripts/db-url.mjs so local dev matches staging.

   The pool is cached on globalThis so Next.js hot-reload / serverless
   reuse doesn't open a new connection pool per request.
   ========================================================================== */

type GlobalWithPool = typeof globalThis & {
  __patakaribuPgPool?: Pool;
};

const globalForPool = globalThis as GlobalWithPool;

function buildConnectionString(): string {
  const direct = process.env.DATABASE_URL?.trim();
  if (direct && direct.includes("@")) return direct;

  // local dev: build from .env.local short form
  //   DATABASE_URL=postgresql://postgres.<ref>:5432
  //   DATABASE_PASSWORD=<password>
  let localUrl = "";
  let localPassword = process.env.DATABASE_PASSWORD ?? "";
  try {
    const text = readFileSync(path.join(process.cwd(), ".env.local"), "utf8");
    const urlMatch = text.match(
      /DATABASE_URL\s*=\s*"?postgresql:[^"'\s]+"|DATABASE_URL\s*=\s*"?postgresql:\/\/[^\s"']+/
    );
    if (urlMatch)
      localUrl = urlMatch[0]
        .replace(/DATABASE_URL\s*=\s*"?/, "")
        .trim()
        .replace(/^"|"$/g, "");
    const passMatch = text.match(/DATABASE_PASSWORD\s*=\s*(.+)/);
    if (passMatch) localPassword = passMatch[1].trim().replace(/^"|"$/g, "");
  } catch {
    // no .env.local — fall back to env only
  }

  if (localUrl.includes("@")) return localUrl;
  if (localUrl && localPassword) {
    const poolerHost = process.env.SUPABASE_POOLER_HOST?.trim() || process.env.DATABASE_POOLER_HOST?.trim();
    const envRef = process.env.SUPABASE_PROJECT_REF?.trim();
    const ref = localUrl.includes("postgres.")
      ? localUrl.split("postgres.")[1]?.split(":")[0]?.split("/")[0] ?? envRef ?? ""
      : envRef ?? "";

    if (poolerHost && ref) {
      return `postgresql://postgres.${ref}:${encodeURIComponent(localPassword)}@${poolerHost}/postgres`;
    }

    // Dev-only fallback for this project's known pooler (avoid hardcoded infra in prod).
    if (process.env.NODE_ENV !== "production") {
      const fallbackRef = ref || "fvmubuvujowmhotxjcak";
      const fallbackHost = poolerHost || "aws-0-eu-west-1.pooler.supabase.com:6543";
      return `postgresql://postgres.${fallbackRef}:${encodeURIComponent(localPassword)}@${fallbackHost}/postgres`;
    }
  }

  throw new Error(
    "DATABASE_URL is missing or malformed. Copy .env.example to .env.local and fill in your Supabase pooler URL."
  );
}

function createPool(): Pool {
  const raw = buildConnectionString();
  // Supabase PgBouncer (transaction mode) can't handle prepared statements —
  // node-postgres sends them by default and gets "Connection terminated unexpectedly".
  // Disabling them via the Pool option (casted, @types/pg doesn't expose it but pg supports it) fixes the flaky timeouts.
  const connectionString = /prepared=false/.test(raw)
    ? raw
    : `${raw}${raw.includes("?") ? "&" : "?"}prepared=false`;

  // Verify TLS certificates by default. Allow explicit opt-out only for
  // local/dev troubleshooting: DB_SSL_REJECT_UNAUTHORIZED=false
  const sslRejectUnauthorized = process.env.DB_SSL_REJECT_UNAUTHORIZED !== "false";

  /* Supabase's pooler certificate chain is anchored in its own 2021 CA, which
     is not in Node's public trust store. Add it alongside the public roots so
     verification can stay on (the default) instead of failing every query
     with "self-signed certificate in certificate chain". DB_SSL_CA overrides
     this for databases that use a different private CA. */
  const extraCa = process.env.DB_SSL_CA?.replace(/\\n/g, "\n").trim();
  const ssl = {
    ca: extraCa ? [...rootCertificates, extraCa] : [...rootCertificates, SUPABASE_POOLER_CA],
    rejectUnauthorized: sslRejectUnauthorized,
  };

  const pool = new Pool({
    connectionString,
    ssl,
    max: 3,
    idleTimeoutMillis: 15_000,
    connectionTimeoutMillis: 30_000,
    keepAlive: true,
  } as ConstructorParameters<typeof Pool>[0] & { prepare?: boolean });
  // Ignore pool-level ECONNRESET / timeouts from the pooler so one bad connection doesn't kill the process
  pool.on("error", (err) => {
    console.warn("[db] pool error (ignored):", (err as Error).message);
  });
  return pool;
}

export const pgPool = globalForPool.__patakaribuPgPool ?? createPool();

if (process.env.NODE_ENV !== "production") {
  globalForPool.__patakaribuPgPool = pgPool;
}

export const db = drizzle(pgPool);

/* expose the pool for graceful shutdown in tests/scripts */
export async function closeDb() {
  await pgPool.end();
}
