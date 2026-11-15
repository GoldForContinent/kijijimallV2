import { NextResponse } from "next/server";

export type ParseFail = { ok: false; response: NextResponse };
export type ParseOk<T> = { ok: true; value: T };
export type ParseResult<T> = ParseOk<T> | ParseFail;

export function bad(message: string, status = 400): ParseFail {
  return { ok: false, response: NextResponse.json({ ok: false, error: message }, { status }) };
}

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

export function requireInt(
  body: Record<string, unknown>,
  key: string,
  opts?: { min?: number; max?: number; message?: string; status?: number }
): ParseResult<number> {
  const value = getInt(body, key);
  if (!Number.isInteger(value)) return bad(opts?.message ?? `Invalid ${key}`, opts?.status ?? 400);
  if (opts?.min != null && value < opts.min) return bad(opts?.message ?? `Invalid ${key}`, opts?.status ?? 400);
  if (opts?.max != null && value > opts.max) return bad(opts?.message ?? `Invalid ${key}`, opts?.status ?? 400);
  return { ok: true, value };
}

export function requireString(
  body: Record<string, unknown>,
  key: string,
  opts?: { trim?: boolean; minLen?: number; maxLen?: number; message?: string; status?: number; fallback?: string }
): ParseResult<string> {
  const raw = opts?.trim === false ? getString(body, key, opts?.fallback ?? "") : getTrimmedString(body, key, opts?.fallback ?? "");
  if (opts?.minLen != null && raw.length < opts.minLen) return bad(opts?.message ?? `Invalid ${key}`, opts?.status ?? 400);
  if (opts?.maxLen != null && raw.length > opts.maxLen) return bad(opts?.message ?? `Invalid ${key}`, opts?.status ?? 400);
  return { ok: true, value: raw };
}

export function optionalString(body: Record<string, unknown>, key: string, opts?: { trim?: boolean; maxLen?: number }): string | null {
  const v = body[key];
  if (v == null) return null;
  const s = (opts?.trim === false ? getString(body, key) : getTrimmedString(body, key));
  if (s === "") return null;
  return opts?.maxLen != null ? s.slice(0, opts.maxLen) : s;
}
