// drizzle-kit config — Postgres (Supabase)
// Reads DATABASE_URL from .env.local; uses the pooler connection.
import path from "node:path";
import { readFileSync } from "node:fs";

const envPath = path.join(process.cwd(), ".env.local");
let dbUrl = process.env.DATABASE_URL ?? "";
if (!dbUrl) {
  try {
    const text = readFileSync(envPath, "utf8");
    const m = text.match(/DATABASE_URL\s*=\s*"?postgresql:[^"'\s]+"|DATABASE_URL\s*=\s*"?postgresql:\/\/[^\s"']+/);
    if (m) dbUrl = m[0].replace(/DATABASE_URL\s*=\s*"?/, "").trim().replace(/^"|"$/g, "");
  } catch {
    // .env.local missing — drizzle-kit will error below
  }
}

if (!dbUrl.includes("@")) {
  // short form "postgresql://postgres.<ref>:5432" — assemble pooler URL
  const pass =
    process.env.DATABASE_PASSWORD ??
    (() => {
      try {
        const text = readFileSync(envPath, "utf8");
        const m = text.match(/DATABASE_PASSWORD\s*=\s*(.+)/);
        return m?.[1]?.trim().replace(/^"|"$/g, "") ?? "";
      } catch {
        return "";
      }
    })();
  if (pass) {
    const poolerHost = process.env.SUPABASE_POOLER_HOST?.trim() || process.env.DATABASE_POOLER_HOST?.trim();
    const envRef = process.env.SUPABASE_PROJECT_REF?.trim();
    const ref = dbUrl.includes("postgres.")
      ? dbUrl.split("postgres.")[1]?.split(":")[0]?.split("/")[0] ?? envRef ?? ""
      : envRef ?? "";

    if (poolerHost && ref) {
      dbUrl = `postgresql://postgres.${ref}:${encodeURIComponent(pass)}@${poolerHost}/postgres`;
    } else if (process.env.NODE_ENV !== "production") {
      // Dev-only fallback for this project's known pooler (avoid hardcoded infra in prod).
      dbUrl = `postgresql://postgres.${ref || "fvmubuvujowmhotxjcak"}:${encodeURIComponent(
        pass
      )}@${poolerHost || "aws-0-eu-west-1.pooler.supabase.com:6543"}/postgres`;
    }
  }
}

export default {
  schema: "./src/db/schema.pg.ts",
  out: "./supabase/migrations",
  dialect: "postgresql",
  dbCredentials: {
    url: dbUrl,
  },
};
