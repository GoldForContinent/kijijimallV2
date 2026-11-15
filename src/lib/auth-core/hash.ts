import { createHash } from "node:crypto";

/* sha256 of a document's exact text.
   Kept in its own module (no database, no server-only) so it can be used by
   the agreement trail and covered by tests without pulling in a pool. */
export function sha256Hex(input: string): string {
  return createHash("sha256").update(input, "utf8").digest("hex");
}
