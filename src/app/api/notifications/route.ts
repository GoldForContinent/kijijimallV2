import { rejectCrossSite } from "@/lib/csrf";
import { bad, fromResult, parseJson } from "@/lib/api";
import { deleteNotifications, listMyNotifications, markNotificationsRead } from "@/lib/notifications";

export const dynamic = "force-dynamic";

export async function GET() {
  return fromResult(await listMyNotifications());
}

/** Mark a single notification (or all, with { all: true }) as read. */
export async function PATCH(req: Request) {
  const csrf = rejectCrossSite(req);
  if (csrf) return csrf;
  const body = await parseJson<{ id?: number; all?: boolean }>(req);
  if (!body) return bad("Bad request", 400);
  return fromResult(await markNotificationsRead(body));
}

export async function DELETE(req: Request) {
  const csrf = rejectCrossSite(req);
  if (csrf) return csrf;
  const body = await parseJson<{ id?: number; all?: boolean }>(req);
  if (!body) return bad("Bad request", 400);
  return fromResult(await deleteNotifications(body));
}
