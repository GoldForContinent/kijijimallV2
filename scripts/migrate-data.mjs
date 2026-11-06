// Copy mock data from local SQLite (kijiji.db) to Supabase Postgres.
// Usage: node scripts/migrate-data.mjs
// Uses scripts/db-url.mjs for the pooler URL. Truncates tables first.
import Database from "better-sqlite3";
import pg from "pg";
import { poolerUrl } from "./db-url.mjs";

const sqlitePath = new URL("../kijiji.db", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const lite = new Database(sqlitePath, { readonly: true });

// Suppress the "group" keyword problem by quoting all identifiers
pg.types.setTypeParser(114, (v) => v); // jsonb stays raw string — we JSON.stringify ourselves

const pool = new pg.Pool({ connectionString: poolerUrl() });

const tables = [
  "zones",
  "business_types",
  "users",
  "stores",
  "store_categories",
  "products",
  "deals",
  "riders",
  "orders",
  "vendor_settlements",
  "consultations",
  "listings",
  "service_photos",
  "housing",
  "housing_photos",
  "viewing_requests",
  "banners",
  "settings",
  "wishlists",
  "homepage_sections",
  "store_photos",
  "store_reviews",
  "store_announcements",
  "wishlist_shares",
];

/**
 * Columns SQLite stored as TEXT that are actually JSON in Postgres.
 * We parse JSON-looking strings to JS objects so pg sends proper jsonb.
 * We NEVER rely on plain SQL literal quoting — we always send parameters.
 */
const JSONB_COLS = new Set([
  "starter_categories",
  "items",
  "operating_hours",
  "options",
  "status_log",
  "amenities",
]);

const TS_COLS = new Set([
  "created_at",
  "updated_at",
  "ends_at",
  "starts_at",
  "due_at",
  "paid_at",
  "expires_at",
  "agreement_signed_at",
  "location_updated_at",
]);

const BOOL_COLS = new Set([
  "is_active",
  "is_approved",
  "is_featured",
  "is_open",
  "is_verified",
  "is_negotiable",
  "is_sold",
  "is_enabled",
]);

function sqliteColumns(table) {
  return lite.prepare(`PRAGMA table_info("${table}")`).all().map((c) => c.name);
}

function toDate(v) {
  if (v === null || v === undefined) return null;
  if (typeof v === "number") return new Date(v);
  if (typeof v === "string" && /^\d{10,13}$/.test(v.trim())) return new Date(Number(v));
  return v;
}

/** Safely convert a sqlite value to a pg-safe value. */
function pgSafeValue(col, v) {
  if (v === null || v === undefined) return null;
  if (BOOL_COLS.has(col) && typeof v === "number") return v === 1;
  if (TS_COLS.has(col)) return toDate(v);
  if (JSONB_COLS.has(col) && typeof v === "string") {
    const t = v.trim();
    // ALWAYS send jsonb as a JSON string; pg will parse it server-side.
    if (t.startsWith("[") || t.startsWith("{")) {
      try {
        const parsed = JSON.parse(t);
        return JSON.stringify(parsed);
      } catch {
        return JSON.stringify(t);
      }
    }
    return JSON.stringify(t);
  }
  return v;
}

/**
 * Build an INSERT with safely-quoted identifiers.
 * Postgres requires double quotes around reserved words like "group".
 */
function insertSql(table, cols, batchSize) {
  const colList = cols.map((c) => `"${c}"`).join(", ");
  const values = [];
  for (let r = 0; r < batchSize; r++) {
    const placeholders = cols.map((_, j) => `$${r * cols.length + j + 1}`);
    values.push(`(${placeholders.join(", ")})`);
  }
  return `INSERT INTO "${table}" (${colList}) VALUES ${values.join(", ")} ON CONFLICT DO NOTHING`;
}

async function main() {
  console.log("Truncating public tables…");
  await pool.query(`TRUNCATE TABLE ${tables.join(", ")} RESTART IDENTITY CASCADE`);

  for (const table of tables) {
    const cols = sqliteColumns(table);
    if (cols.length === 0) {
      console.log(`skip ${table} (not in sqlite)`);
      continue;
    }
    const rows = lite.prepare(`SELECT ${cols.map((c) => `"${c}"`).join(", ")} FROM "${table}"`).all();

    const pgCols = (
      await pool.query(
        "SELECT column_name FROM information_schema.columns WHERE table_schema='public' AND table_name=$1 ORDER BY ordinal_position",
        [table]
      )
    ).rows.map((r) => r.column_name);
    const useCols = cols.filter((c) => pgCols.includes(c));

    if (rows.length === 0 || useCols.length === 0) {
      console.log(`${table}: 0 rows`);
      continue;
    }

    let inserted = 0;
    for (let i = 0; i < rows.length; i += 50) {
      const batch = rows.slice(i, i + 50);
      const params = [];
      for (let r = 0; r < batch.length; r++) {
        const row = batch[r];
        for (const col of useCols) {
          params.push(pgSafeValue(col, row[col]));
        }
      }
      const sqlText = insertSql(table, useCols, batch.length);
      await pool.query(sqlText, params);
      inserted += batch.length;
    }
    console.log(`${table}: ${inserted} rows`);
  }

  console.log("Done.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(async () => {
    lite.close();
    await pool.end();
  });
