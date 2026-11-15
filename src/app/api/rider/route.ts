import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/session";
import { rejectCrossSite } from "@/lib/csrf";
import { myRider } from "@/lib/rider/auth";
import { getRiderDashboard } from "@/lib/rider/dashboard";
import { clientIp, recordRiderMutation, tooManyRiderMutations } from "@/lib/rider/throttle";
import { dispatchRiderMutation } from "@/lib/rider/mutations";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await myRider();
  if (auth.error) return NextResponse.json({ ok: false, error: auth.error }, { status: 403 });
  return getRiderDashboard(auth.rider!);
}

export async function POST(req: Request) {
  const csrf = rejectCrossSite(req);
  if (csrf) return csrf;
  const ip = clientIp(req);
  const preAuth = await getSessionUser().catch(() => null);
  if (await tooManyRiderMutations(preAuth?.id ?? null, ip)) {
    return NextResponse.json({ ok: false, error: "Too many requests. Please try again later." }, { status: 429 });
  }
  const auth = await myRider({ forMutation: true });
  if (auth.error) return NextResponse.json({ ok: false, error: auth.error }, { status: 403 });
  const rider = auth.rider!;

  let body: Record<string, unknown> = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Bad request" }, { status: 400 });
  }
  const action = String(body.action ?? "");
  await recordRiderMutation(auth.user?.id ?? preAuth?.id ?? rider.userId ?? null, ip);

  const res = await dispatchRiderMutation({
    action,
    body,
    rider,
    user: auth.user,
    ip,
  });
  if (!res) return NextResponse.json({ ok: false, error: "Unknown action" }, { status: 400 });
  return res;
}
