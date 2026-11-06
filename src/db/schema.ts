/**
 * Re-export shim — Postgres schema is canonical.
 *
 * Server code imports "@/db/schema" (SQLite originally). To keep the
 * production Postgres path as the only one, we re-export schema.pg.
 * Local SQLite prototyping files still live in schema.sqlite.ts for
 * reference; the app itself runs on Postgres.
 */
export * from "./schema.pg";
