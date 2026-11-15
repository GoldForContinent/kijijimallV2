import { db } from "@/db";
import { authEvents } from "@/db/schema";
import { and, count, eq, gte, lt } from "drizzle-orm";

const OTP_WINDOW_MS = 15 * 60 * 1000;
const MAX_OTP_FAILURES_PER_RIDER = 10;
const MAX_OTP_FAILURES_PER_IP = 30;
const OTP_EVENT_RETENTION_MS = 7 * 24 * 60 * 60 * 1000;
const RIDER_MUTATION_WINDOW_MS = 15 * 60 * 1000;
const MAX_RIDER_MUTATIONS_PER_USER = 180;
const MAX_RIDER_MUTATIONS_PER_IP = 240;

export function clientIp(req: Request): string | null {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim() || null;
  return req.headers.get("x-real-ip") ?? null;
}

export async function tooManyOtpAttempts(riderIdentifier: string, ip: string | null): Promise<boolean> {
  const since = new Date(Date.now() - OTP_WINDOW_MS);

  const [byRider] = await db
    .select({ n: count() })
    .from(authEvents)
    .where(
      and(
        eq(authEvents.identifier, riderIdentifier),
        eq(authEvents.success, false),
        gte(authEvents.createdAt, since)
      )
    );
  if (Number(byRider?.n ?? 0) >= MAX_OTP_FAILURES_PER_RIDER) return true;

  if (ip) {
    const [byIp] = await db
      .select({ n: count() })
      .from(authEvents)
      .where(and(eq(authEvents.ip, ip), eq(authEvents.success, false), gte(authEvents.createdAt, since)))
      .catch(() => [{ n: 0 }] as any);
    if (Number(byIp?.n ?? 0) >= MAX_OTP_FAILURES_PER_IP) return true;
  }
  return false;
}

export async function recordOtpEvent(identifier: string, ip: string | null, success: boolean, userId: number | null) {
  try {
    await db.insert(authEvents).values({ identifier, ip, success, userId });
    if (Math.random() < 0.05) {
      await db.delete(authEvents).where(lt(authEvents.createdAt, new Date(Date.now() - OTP_EVENT_RETENTION_MS)));
    }
  } catch (e) {
    console.warn("[rider] otp event log failed:", (e as Error).message);
  }
}

export async function tooManyRiderMutations(userId: number | null, ip: string | null): Promise<boolean> {
  const since = new Date(Date.now() - RIDER_MUTATION_WINDOW_MS);
  if (userId != null) {
    const [byUser] = await db
      .select({ n: count() })
      .from(authEvents)
      .where(and(eq(authEvents.identifier, `rider:mut:${userId}`), gte(authEvents.createdAt, since)));
    if (Number(byUser?.n ?? 0) >= MAX_RIDER_MUTATIONS_PER_USER) return true;
  }
  if (ip) {
    const [byIp] = await db
      .select({ n: count() })
      .from(authEvents)
      .where(and(eq(authEvents.identifier, `rider:mut:ip:${ip}`), gte(authEvents.createdAt, since)));
    if (Number(byIp?.n ?? 0) >= MAX_RIDER_MUTATIONS_PER_IP) return true;
  }
  return false;
}

export async function recordRiderMutation(userId: number | null, ip: string | null) {
  try {
    if (userId != null) await db.insert(authEvents).values({ identifier: `rider:mut:${userId}`, ip, success: true, userId });
    if (ip) await db.insert(authEvents).values({ identifier: `rider:mut:ip:${ip}`, ip, success: true, userId });
  } catch {
    /* best effort */
  }
}
