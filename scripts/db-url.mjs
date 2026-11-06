// Build Supabase pooler + direct URLs from .env.local
// Local-only migration tooling — never import from the browser or server code.
import { readFileSync } from "node:fs";
import path from "node:path";

const envPath = path.join(process.cwd(), ".env.local");
const text = readFileSync(envPath, "utf8");

function grab(name) {
  // Line-based parse (CRLF-safe). Split into lines, find the key, take the rest.
  const lines = text.split(/\r?\n/);
  for (const line of lines) {
    if (!line.startsWith(name + "=") && !line.startsWith(name + " =")) continue;
    // everything after the first '=' is the value
    const eq = line.indexOf("=");
    let raw = line.slice(eq + 1).trim();
    // strip surrounding quotes if present
    if ((raw.startsWith('"') && raw.endsWith('"')) || (raw.startsWith("'") && raw.endsWith("'"))) {
      raw = raw.slice(1, -1).trim();
    }
    // cut at whitespace (passwords cannot contain spaces)
    raw = raw.split(/\s+/)[0].trim();
    return raw;
  }
  return "";
}

export const PROJECT_REF = "fvmubuvujowmhotxjcak";
export const REGION = "eu-west-1";

export function dbPassword() {
  const direct = grab("DIRECT_URL") || grab("DATABASE_URL");
  // parse password from the pooler-style URL if present
  // DIRECT_URL form: postgresql://postgres:<password>@db.<ref>.supabase.co:5432/postgres
  // The password itself may contain '@', so greedy match to the LAST '@' before :5432
  const m = direct.match(/postgresql:\/\/[^:]+:(.+?)@db\./) || direct.match(/postgresql:\/\/[^:]+:(.+?)@aws-/);
  if (m) return decodeURIComponent(m[1]);
  return grab("DATABASE_PASSWORD") || process.env.DB_PASSWORD || "";
}

export function poolerUrl() {
  const raw = grab("DATABASE_URL");
  if (raw.includes("@")) return raw;
  const pass = dbPassword();
  if (!pass) throw new Error("DB password missing from .env.local");
  const encoded = encodeURIComponent(pass);
  console.warn("[db-url] pooler auth — password length:", pass.length, "encoded len:", encoded.length);
  return `postgresql://postgres.${PROJECT_REF}:${encoded}@aws-0-${REGION}.pooler.supabase.com:6543/postgres`;
}

// also export the pieces for drizzle-kit config
export function pgPoolConfig() {
  return {
    host: `aws-0-${REGION}.pooler.supabase.com`,
    port: 6543,
    user: `postgres.${PROJECT_REF}`,
    password: dbPassword(),
    database: "postgres",
    ssl: { rejectUnauthorized: false },
  };
}

export function directUrl() {
  const pass = dbPassword();
  // referenced for completeness
  void pass;
  if (!pass) throw new Error("DB password missing from .env.local");
  return `postgresql://postgres:${encodeURIComponent(pass)}@db.${PROJECT_REF}.supabase.co:5432/postgres`;
}
