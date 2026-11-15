import { NextResponse } from "next/server";
import { rejectCrossSite } from "@/lib/csrf";
import { claimOrderPayment, clientIp } from "@/lib/orders/paymentClaim";

export const dynamic = "force-dynamic";

/* ==========================================================================
   "I have paid".

   The customer's money goes straight to the vendor's M-Pesa till, so the
   platform cannot see it happen. What it can do is record the claim: the
   M-Pesa confirmation code the customer got from Safaricom, and when they
   said they paid. The vendor then checks their own statement and confirms.

   The code is a cross-check, not proof — the vendor's statement is the
   evidence. That is recorded too, with who confirmed and when.
   ========================================================================== */

export async function POST(req: Request) {
  const csrf = rejectCrossSite(req);
  if (csrf) return csrf;
  let body: { orderId?: number; code?: string; t?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Bad request" }, { status: 400 });
  }

  const result = await claimOrderPayment(body, clientIp(req));
  if (!result.ok) return NextResponse.json({ ok: false, error: result.error }, { status: result.status });
  return NextResponse.json({ ok: true, data: result.data });
}
