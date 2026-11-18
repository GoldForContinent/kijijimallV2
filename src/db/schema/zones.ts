/**
 * Backward-compatible re-export. The canonical `zones` table now lives in
 * `core.ts` alongside the other app-wide entities, and carries `countyId`.
 * Older imports of `@/db/schema/zones` keep working, but new code should
 * import from `@/db/schema`.
 */
export { zones, type Zone } from "./core";
