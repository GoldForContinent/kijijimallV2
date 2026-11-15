import { NextResponse } from "next/server";
import { rejectCrossSite } from "@/lib/csrf";
import { adminBad, adminForbidden, readJsonBody, requireAdmin } from "@/lib/adminApi";
import { getAdminDashboard } from "@/lib/admin/dashboard";

export const dynamic = "force-dynamic";

/* ================= GET — dashboard data ================= */

export async function GET(req: Request) {
  const admin = await requireAdmin();
  if (!admin) return adminForbidden();
  return getAdminDashboard(req);
}


/* ================= POST — actions ================= */

export async function POST(req: Request) {
  const csrf = rejectCrossSite(req);
  if (csrf) return csrf;
  const admin = await requireAdmin();
  if (!admin) return adminForbidden();

  const body = await readJsonBody(req);
  if (!body) return adminBad("Bad request", 400);
  const action = String(body.action ?? "");
  const { dispatchAdminMutation } = await import("@/lib/admin/mutations/dispatch");
  const res = await dispatchAdminMutation(admin, action, body);
  if (!res) return NextResponse.json({ ok: false, error: "Unknown action" }, { status: 400 });
  return res;
}
