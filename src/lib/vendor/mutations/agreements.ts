import { NextResponse } from "next/server";
import { acceptAgreement, currentAgreement } from "@/lib/agreement";
import type { stores } from "@/db/schema";
import { getTrimmedString } from "./validate";

const ok = () => NextResponse.json({ ok: true });
type Store = typeof stores.$inferSelect;
type User = { id: number };
type AgreementAcceptInput = { typedName: string };

export async function handleVendorAgreementAction(
  action: string,
  store: Store,
  authUser: User,
  body: Record<string, unknown>,
  req: Request
) {
  if (action !== "agreementAccept") return null;

  /* ---------- accept the vendor agreement ----------
     The acceptance is the evidence: which version, when, from where, and
     the hash of the exact text that was on screen. */
  const input: AgreementAcceptInput = { typedName: getTrimmedString(body, "typedName") };
  const version = await currentAgreement();
  if (!version) {
    return NextResponse.json(
      { ok: false, error: "There is no agreement version open for acceptance yet" },
      { status: 400 }
    );
  }
  if (input.typedName.length < 3) {
    return NextResponse.json(
      { ok: false, error: "Type your full name to confirm you accept the agreement" },
      { status: 400 }
    );
  }
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;
  const userAgent = req.headers.get("user-agent") ?? null;
  const result = await acceptAgreement({
    storeId: store.id,
    userId: authUser.id,
    versionId: version.id,
    ip,
    userAgent,
    typedName: input.typedName,
  });
  if ("error" in result) {
    return NextResponse.json({ ok: false, error: result.error }, { status: 400 });
  }
  return ok();
}
