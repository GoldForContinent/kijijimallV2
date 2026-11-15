import { NextResponse } from "next/server";

export type ApiFail = { ok: false; status: number; error: string };

export function clientIp(req: Request): string | null {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim() || null;
  return req.headers.get("x-real-ip") ?? null;
}

export function ok<T extends Record<string, unknown>>(data: T = {} as T, status = 200) {
  return NextResponse.json({ ok: true, ...data }, { status });
}

export function bad(error: string, status = 400) {
  return NextResponse.json({ ok: false, error }, { status });
}

export function fromResult<T extends { ok: true } & Record<string, unknown>>(result: T | ApiFail): NextResponse {
  if (!result.ok) return bad(result.error, result.status);
  const { ok: _ok, status: _status, ...rest } = result as any;
  return NextResponse.json({ ok: true, ...rest });
}

export async function parseJson<T = Record<string, unknown>>(req: Request): Promise<T | null> {
  try {
    return (await req.json()) as T;
  } catch {
    return null;
  }
}

export function fail(error: string, status = 400): ApiFail {
  return { ok: false, status, error };
}
