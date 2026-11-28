import { and, count, eq, gte } from "drizzle-orm";
import { db } from "@/db";
import { authEvents } from "@/db/schema";
import {
  EMAIL_DAY_MS,
  EMAIL_WINDOW_MS,
  emailDayIdentifier,
  emailWindowIdentifier,
  MAX_EMAILS_PER_DAY,
  MAX_EMAILS_PER_HOUR,
} from "./email-throttle-keys";

export * from "./email-throttle-keys";

async function countEvents(identifier: string, since: Date): Promise<number> {
  const [row] = await db
    .select({ n: count() })
    .from(authEvents)
    .where(
      and(
        eq(authEvents.identifier, identifier),
        gte(authEvents.createdAt, since)
      )
    );
  return Number(row?.n ?? 0);
}

/** True when either shared verification-email budget is exhausted. */
export async function tooManyEmails(now: number = Date.now()): Promise<boolean> {
  const [perHour, perDay] = await Promise.all([
    countEvents(emailWindowIdentifier(now), new Date(now - EMAIL_WINDOW_MS)),
    countEvents(emailDayIdentifier(now), new Date(now - EMAIL_DAY_MS)),
  ]);
  return perHour >= MAX_EMAILS_PER_HOUR || perDay >= MAX_EMAILS_PER_DAY;
}

/** Call only after Supabase confirms that a verification email was sent. */
export async function recordEmailSent(now: number = Date.now()): Promise<void> {
  try {
    await db.insert(authEvents).values([
      { identifier: emailWindowIdentifier(now), success: true },
      { identifier: emailDayIdentifier(now), success: true },
    ]);
  } catch {
    /* Logging must never turn a successful signup into a failed response. */
  }
}
