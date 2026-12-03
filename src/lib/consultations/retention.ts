import { and, inArray, isNotNull, isNull, lt, or } from "drizzle-orm";
import { db } from "@/db";
import { consultations } from "@/db/schema";
import {
  CONSULTATION_RETENTION_DAYS,
  CONSULTATION_SWEEP_CHANCE,
  PRESCRIPTION_IMAGE_RETENTION_DAYS,
} from "./policy";

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Enforce the pharmacy retention policy:
 *   - clear prescription photos and symptom notes after 30 days
 *   - delete completed consultations that are not tied to an order after 1 year
 *
 * Returns how many rows were touched so the ops script can report it.
 */
export async function pruneConsultations(now = new Date()) {
  const imageCutoff = new Date(now.getTime() - PRESCRIPTION_IMAGE_RETENTION_DAYS * DAY_MS);
  const cleared = await db
    .update(consultations)
    .set({ prescriptionImage: null, symptoms: null })
    .where(
      and(
        or(isNotNull(consultations.prescriptionImage), isNotNull(consultations.symptoms)),
        lt(consultations.createdAt, imageCutoff)
      )
    )
    .returning({ id: consultations.id });

  const recordCutoff = new Date(now.getTime() - CONSULTATION_RETENTION_DAYS * DAY_MS);
  const removed = await db
    .delete(consultations)
    .where(
      and(
        lt(consultations.createdAt, recordCutoff),
        isNull(consultations.orderId),
        inArray(consultations.status, ["approved", "rejected", "dispensed"])
      )
    )
    .returning({ id: consultations.id });

  return { clearedImages: cleared.length, removedRecords: removed.length };
}

/**
 * Best-effort sweep that piggybacks on real traffic. Serverless deployments
 * have no cron in this repo, so a small percentage of pharmacy requests keeps
 * the policy moving without adding latency to the other 98%.
 */
export async function maybePruneConsultations(): Promise<void> {
  if (Math.random() >= CONSULTATION_SWEEP_CHANCE) return;
  try {
    await pruneConsultations();
  } catch (error) {
    console.warn("[privacy] consultation retention sweep failed:", (error as Error).message);
  }
}
