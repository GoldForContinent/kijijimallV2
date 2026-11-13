import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/session";
import { currentAgreement, vendorAgreementStatus } from "@/lib/agreement";

export const dynamic = "force-dynamic";

/* The full text of the agreement a vendor is asked to accept, plus whether
   they have accepted it. The body is only sent here, not on every dashboard
   poll. */
export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ ok: false, error: "Sign in first." }, { status: 401 });
  if (user.role === "customer") {
    return NextResponse.json({ ok: false, error: "Not a vendor account" }, { status: 403 });
  }

  const version = await currentAgreement();
  if (!version) {
    return NextResponse.json({
      ok: true,
      data: { version: null, body: null, required: false, accepted: false },
    });
  }

  const storeId = user.storeId ?? null;
  const status = storeId ? await vendorAgreementStatus(storeId) : null;

  return NextResponse.json({
    ok: true,
    data: {
      version: version.version,
      title: version.title,
      body: version.body,
      effectiveFrom: version.effectiveFrom.toISOString(),
      feeSchedule: version.feeSchedule,
      required: status?.required ?? false,
      accepted: status?.accepted ?? false,
      acceptedAt: status?.acceptedAt?.toISOString() ?? null,
      acceptedVersion: status?.acceptedVersion ?? null,
    },
  });
}
