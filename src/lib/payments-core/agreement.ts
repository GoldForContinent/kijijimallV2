import "server-only";
import { db } from "@/db";
import { agreementVersions, vendorAgreements } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { sha256Hex } from "@/lib/hash";

/* ==========================================================================
   The vendor agreement.

   Under Kenya's KICA s.83J a contract is not invalid because it was made
   electronically, and the Business Laws (Amendment) Act 2020 allows
   electronic signatures on contracts. What actually decides whether the
   agreement can be relied on later is the evidence trail, so this module
   keeps one rule: the vendor accepts a *version*, and the exact text of that
   version is hashed at the moment of acceptance. The document cannot be
   edited afterwards without the hash no longer matching.

   A scanned or drawn signature is not an advanced electronic signature and
   would not be worth relying on in a dispute, so nothing here depends on
   one: acceptance is a deliberate action by an identified, signed-in
   account, and that record is what we keep.
   ========================================================================== */

export interface AgreementVersion {
  id: number;
  version: string;
  title: string;
  body: string;
  feeSchedule: Record<string, unknown>;
  effectiveFrom: Date;
  isDraft: boolean;
}

/** sha256 of the exact text a vendor accepts. */
export function documentHash(body: string): string {
  return sha256Hex(body);
}

/** The version vendors are asked to accept: the newest published one. */
export async function currentAgreement(): Promise<AgreementVersion | null> {
  const [row] = await db
    .select()
    .from(agreementVersions)
    .where(eq(agreementVersions.isDraft, false))
    .orderBy(desc(agreementVersions.effectiveFrom))
    .limit(1);
  return row ?? null;
}

/** Every version, newest first (admins see drafts too). */
export async function allAgreements(): Promise<AgreementVersion[]> {
  return db
    .select()
    .from(agreementVersions)
    .orderBy(desc(agreementVersions.effectiveFrom));
}

export interface VendorAgreementStatus {
  /** is there a published version this vendor has not accepted? */
  required: boolean;
  version: AgreementVersion | null;
  /** has this vendor accepted the current version? */
  accepted: boolean;
  acceptedAt: Date | null;
  acceptedVersion: string | null;
  documentHash: string | null;
}

/** Whether this store still has to sign, and what they signed. */
export async function vendorAgreementStatus(storeId: number): Promise<VendorAgreementStatus> {
  const current = await currentAgreement();

  const [accepted] = await db
    .select({
      acceptedAt: vendorAgreements.acceptedAt,
      documentHash: vendorAgreements.documentHash,
      version: agreementVersions.version,
      versionId: agreementVersions.id,
      revokedAt: vendorAgreements.revokedAt,
    })
    .from(vendorAgreements)
    .innerJoin(agreementVersions, eq(vendorAgreements.versionId, agreementVersions.id))
    .where(eq(vendorAgreements.storeId, storeId))
    .orderBy(desc(vendorAgreements.acceptedAt))
    .limit(1);

  const live = accepted && !accepted.revokedAt ? accepted : null;
  const upToDate = !!current && !!live && live.versionId === current.id;

  return {
    required: !!current && !upToDate,
    version: current,
    accepted: upToDate,
    acceptedAt: live?.acceptedAt ?? null,
    acceptedVersion: live?.version ?? null,
    documentHash: live?.documentHash ?? null,
  };
}

/**
 * Record a vendor's acceptance.
 *
 * Accepting a new version replaces the old acceptance, so the trail shows
 * every version the vendor has agreed to and when.
 */
export async function acceptAgreement(params: {
  storeId: number;
  userId: number;
  versionId: number;
  ip?: string | null;
  userAgent?: string | null;
  typedName?: string | null;
}) {
  const [version] = await db
    .select()
    .from(agreementVersions)
    .where(eq(agreementVersions.id, params.versionId))
    .limit(1);
  if (!version) return { error: "That agreement version no longer exists" as const };
  if (version.isDraft) {
    return { error: "That version is a draft and is not open for acceptance" as const };
  }

  const hash = documentHash(version.body);

  /* One live agreement per store: accepting a new version replaces the old. */
  await db
    .update(vendorAgreements)
    .set({ revokedAt: new Date(), revokedReason: "Superseded by a newer version" })
    .where(eq(vendorAgreements.storeId, params.storeId));

  const [row] = await db
    .insert(vendorAgreements)
    .values({
      storeId: params.storeId,
      userId: params.userId,
      versionId: version.id,
      method: "click_through",
      typedName: params.typedName ?? null,
      documentHash: hash,
      acceptedIp: params.ip ?? null,
      acceptedUserAgent: params.userAgent ?? null,
    })
    .returning();

  return { agreement: row, version, hash };
}
