import { db } from "@/db";
import { adminAuditLog, riders } from "@/db/schema";
import { eq, sql } from "drizzle-orm";
import { getAdminViewMode } from "@/lib/adminView";
import { getSessionUser } from "@/lib/session";

export type RiderAuth = Awaited<ReturnType<typeof myRider>>;

export async function myRider(opts?: { forMutation?: boolean }) {
  const user = await getSessionUser();
  if (!user) return { error: "Not signed in" as const, user: null, rider: null, assumedByAdmin: false };

  if (user.role === "admin") {
    // Admin rider access must be explicit (admin view switched to rider), not implicit.
    const view = await getAdminViewMode().catch(() => "admin" as const);
    if (view !== "rider") {
      return {
        error: "Switch to rider view to access rider tools." as const,
        user,
        rider: null,
        assumedByAdmin: false,
      };
    }
    const [r] = await db.select().from(riders).where(eq(riders.isActive, true)).orderBy(sql`id`).limit(1);
    if (!r) return { error: "No active rider profile available" as const, user, rider: null, assumedByAdmin: false };
    if (opts?.forMutation) {
      try {
        await db.insert(adminAuditLog).values({
          actorId: user.id,
          actorName: user.name,
          action: "riderAssume",
          targetType: "rider",
          targetId: r.id,
          meta: { mode: "admin_view_rider" },
        });
      } catch {
        /* best effort */
      }
    }
    return { error: null, user, rider: r, assumedByAdmin: true };
  }

  if (user.role !== "rider") return { error: "Riders only" as const, user, rider: null, assumedByAdmin: false };

  const [r] = await db.select().from(riders).where(eq(riders.userId, user.id));
  if (r) return { error: null, user, rider: r, assumedByAdmin: false };

  // Fallback by phone match for rider accounts (demo/legacy linking). Never auto-bind for admins.
  if (user.phone) {
    const [r2] = await db.select().from(riders).where(eq(riders.phone, user.phone)).limit(1);
    if (r2) {
      await db.update(riders).set({ userId: user.id }).where(eq(riders.id, r2.id));
      return { error: null, user, rider: r2, assumedByAdmin: false };
    }
  }

  return { error: "No rider profile linked to this account" as const, user, rider: null, assumedByAdmin: false };
}
