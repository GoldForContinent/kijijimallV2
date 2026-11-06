// Convert src/db/schema.sqlite.ts -> src/db/schema.pg.ts
// Works on generic function-call tokens so it survives formatting changes.
import { readFileSync, writeFileSync } from "node:fs";

const srcPath = new URL("../src/db/schema.sqlite.ts", import.meta.url);
const dstPath = new URL("../src/db/schema.pg.ts", import.meta.url);

let s = readFileSync(srcPath, "utf8");

// 1) dialect import
s = s.replace(/drizzle-orm\/sqlite-core/g, "drizzle-orm/pg-core");

// 2) header block -> pg imports
s = s.replace(
  /import \{\s*\n\s*sqliteTable,\s*\n\s*integer,\s*\n\s*text,\s*\n\s*\} from "drizzle-orm\/pg-core";/g,
  "import {\n  pgTable,\n  serial,\n  integer,\n  text,\n  boolean,\n  jsonb,\n  timestamp,\n} from \"drizzle-orm/pg-core\";"
);

// 3) table + id helpers
s = s.replace(/\bsqliteTable\(/g, "pgTable(");
s = s.replace(/integer\("id"\)\.primaryKey\(\{ autoIncrement: true \}\)/g, 'serial("id").primaryKey()');

// 4) timestamp_ms -> timestamp with timezone
s = s.replace(/integer\("([^"]+)", \{ mode: "timestamp_ms" \}\)/g, 'timestamp("$1", { withTimezone: true, mode: "date" })');

// 5) mode:"boolean" -> boolean
s = s.replace(/integer\("([^"]+)", \{ mode: "boolean" \}\)/g, 'boolean("$1")');

// 6) json modes -> jsonb
//    - capture the full $type<...> generics that follow the json column
//    - inline them onto the jsonb call so the .notNull()/.default() chain survives
s = s.replace(/text\("([^"]+)", \{ mode: "json" \}\)((?:\s*\.\$type<[^>]+>\(\))+)/g, (_g, col, type) => `jsonb("${col}")${type.replace(/\s+/g, " ")}`);
s = s.replace(/text\("([^"]+)", \{ mode: "json" \}\)/g, 'jsonb("$1")');

writeFileSync(dstPath, s, "utf8");
console.log("wrote src/db/schema.pg.ts", s.length, "bytes");
