import "server-only";
import { NextResponse } from "next/server";
import { adminAuditLog } from "@/db/schema";
import { db } from "@/db";
import { getSessionUser } from "@/lib/session";

export type AdminUser = NonNullable<Awaited<ReturnType<typeof getSessionUser>>>;

export async function requireAdmin(): Promise<AdminUser | null> {
  const user = await getSessionUser();
  if (!user || user.role !== "admin") return null;
  return user;
}

export function adminForbidden(message = "Admins only") {
  return NextResponse.json({ ok: false, error: message }, { status: 403 });
}

export function adminBad(message: string, status = 400) {
  return NextResponse.json({ ok: false, error: message }, { status });
}

export function adminNotFound(message = "Not found") {
  return NextResponse.json({ ok: false, error: message }, { status: 404 });
}

export function adminOk(data?: unknown) {
  return data === undefined
    ? NextResponse.json({ ok: true })
    : NextResponse.json({ ok: true, data });
}

export async function readJsonBody<T extends Record<string, unknown> = Record<string, unknown>>(
  req: Request
): Promise<T | null> {
  try {
    return (await req.json()) as T;
  } catch {
    return null;
  }
}

export async function auditAdminAction(
  actor: { id: number; name: string },
  action: string,
  targetType: string,
  targetId: number | null,
  meta: Record<string, unknown> = {}
) {
  try {
    await db.insert(adminAuditLog).values({
      actorId: actor.id,
      actorName: actor.name,
      action,
      targetType,
      targetId: Number.isInteger(targetId) ? targetId : null,
      meta,
    });
  } catch (e) {
    /* Never fail the mutation because the audit write failed; surface it in
       the logs instead. */
    console.warn("[audit] failed:", (e as Error).message);
  }
}
