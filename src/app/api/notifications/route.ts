import { NextResponse } from "next/server";
import { rejectCrossSite } from "@/lib/csrf";
import { deleteNotifications, listMyNotifications, markNotificationsRead } from "@/lib/notifications";

export const dynamic = "force-dynamic";

export async function GET() {
  const result = await listMyNotifications();
  if (!result.ok) return NextResponse.json({ ok: false, error: result.error }, { status: result.status });
  return NextResponse.json({ ok: true, data: result.data });
}

/** Mark a single notification (or all, with { all: true }) as read. */
export async function PATCH(req: Request) {
  const csrf = rejectCrossSite(req);
  if (csrf) return csrf;
  let body: { id?: number; all?: boolean };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Bad request" }, { status: 400 });
  }
  const result = await markNotificationsRead(body);
  if (!result.ok) return NextResponse.json({ ok: false, error: result.error }, { status: result.status });
  return NextResponse.json({ ok: true, ...(result.unread !== undefined ? { unread: result.unread } : {}) });
}

export async function DELETE(req: Request) {
  const csrf = rejectCrossSite(req);
  if (csrf) return csrf;
  let body: { id?: number; all?: boolean };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Bad request" }, { status: 400 });
  }
  const result = await deleteNotifications(body);
  if (!result.ok) return NextResponse.json({ ok: false, error: result.error }, { status: result.status });
  return NextResponse.json({ ok: true });
}
