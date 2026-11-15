export function getString(body: Record<string, unknown>, key: string, fallback = ""): string {
  const v = body[key];
  return typeof v === "string" ? v : v == null ? fallback : String(v);
}

export function getTrimmedString(body: Record<string, unknown>, key: string, fallback = ""): string {
  return getString(body, key, fallback).trim();
}

export function getNumber(body: Record<string, unknown>, key: string, fallback = NaN): number {
  const v = body[key];
  if (typeof v === "number") return v;
  if (typeof v === "string" && v.trim() !== "") return Number(v);
  return fallback;
}

export function getInt(body: Record<string, unknown>, key: string, fallback = NaN): number {
  const n = getNumber(body, key, fallback);
  return Number.isFinite(n) ? Math.trunc(n) : NaN;
}

export function getBoolean(body: Record<string, unknown>, key: string, fallback = false): boolean {
  const v = body[key];
  if (typeof v === "boolean") return v;
  if (v === "true") return true;
  if (v === "false") return false;
  if (v == null) return fallback;
  return Boolean(v);
}

export function optionalString(body: Record<string, unknown>, key: string, opts?: { trim?: boolean; maxLen?: number }): string | null {
  const v = body[key];
  if (v == null) return null;
  const s = opts?.trim === false ? getString(body, key) : getTrimmedString(body, key);
  if (s === "") return null;
  return opts?.maxLen != null ? s.slice(0, opts.maxLen) : s;
}
