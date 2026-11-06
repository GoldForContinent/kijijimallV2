import Database from "better-sqlite3";

/* One-off migration: the consult-first pharmacy table.
   drizzle-kit push trips over an existing unique index on this database, so
   the DDL is applied directly. Safe to run more than once. */
const db = new Database(process.env.DATABASE_PATH ?? "./kijiji.db");

db.exec(`
CREATE TABLE IF NOT EXISTS consultations (
  id integer PRIMARY KEY AUTOINCREMENT,
  store_id integer NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  user_id integer REFERENCES users(id),
  ref text NOT NULL UNIQUE,
  kind text NOT NULL DEFAULT 'consult',
  customer_name text NOT NULL,
  customer_phone text NOT NULL,
  symptoms text,
  prescription_image text,
  status text NOT NULL DEFAULT 'pending',
  pharmacist_note text,
  items text NOT NULL DEFAULT '[]',
  order_id integer REFERENCES orders(id),
  created_at integer NOT NULL
);
`);

const cols = db.prepare("PRAGMA table_info(consultations)").all() as { name: string }[];
console.log("consultations columns:", cols.map((c) => c.name).join(", "));
db.close();
console.log("migration ok");
