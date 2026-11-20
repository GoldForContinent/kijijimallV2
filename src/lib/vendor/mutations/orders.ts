import { NextResponse } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { businessTypes, orderPayments, orders, riders, stores } from "@/db/schema";
import { accrueOrderFee } from "@/lib/fees";
import { getInt } from "./validate";

const ok = () => NextResponse.json({ ok: true });

type Store = typeof stores.$inferSelect;
type User = { id: number; name?: string | null };

export async function handleVendorOrderAction(
  action: string,
  store: Store,
  authUser: User,
  body: Record<string, unknown>
) {
  type StatusVal = (typeof orders.$inferSelect)["status"];
  const orderActions = async (
    to: StatusVal,
    orderId: number,
    extra?: (o: typeof orders.$inferSelect, log: { status: string; at: string; note?: string }[]) => Partial<typeof orders.$inferSelect>,
    opts?: { from?: StatusVal[]; guard?: (o: typeof orders.$inferSelect) => string | null }
  ) => {
    const [o] = await db.select().from(orders).where(eq(orders.id, orderId));
    if (!o || o.storeId !== store.id) return NextResponse.json({ ok: false, error: "Order not found" }, { status: 404 });
    if (opts?.from && !opts.from.includes(o.status)) {
      return NextResponse.json({ ok: false, error: "This order can no longer be changed." }, { status: 409 });
    }
    if (opts?.guard) {
      const guardError = opts.guard(o);
      if (guardError) return NextResponse.json({ ok: false, error: guardError }, { status: 400 });
    }
    const log = [...o.statusLog, { status: to, at: new Date().toISOString() }];
    await db
      .update(orders)
      .set({ status: to, updatedAt: new Date(), statusLog: log, ...(extra ? extra(o, log) : {}) })
      .where(eq(orders.id, orderId));
    if (to === "delivered" && o.riderId) {
      await db.update(riders).set({ jobsCount: sql`${riders.jobsCount} + 1` }).where(eq(riders.id, o.riderId));
    }
    return ok();
  };

  /* A platform fee is earned when an order is both delivered and paid,
     whatever order those two events arrive in. The fee is what the vendor
     owes the platform under their agreement. */
  const settleIfDone = async (orderId: number) => {
    const [o] = await db.select().from(orders).where(eq(orders.id, orderId));
    if (!o || o.storeId !== store.id) return;
    if (o.status !== "delivered" || o.paymentStatus !== "paid") return;
    if (!o.platformFee || o.platformFee <= 0) return;
    await accrueOrderFee(o);
  };

  const orderIdInput = getInt(body, "orderId");

  switch (action) {
    case "accept": {
      const isMenu =
        (await db.select().from(businessTypes).where(eq(businessTypes.id, store.businessTypeId)))[0]?.flowType ===
        "menu";
      return orderActions(isMenu ? "preparing" : "accepted", orderIdInput, undefined, {
        from: ["placed"],
        guard: (o) =>
          o.paymentMethod === "cod" || o.paymentStatus === "paid"
            ? null
            : "Confirm payment before accepting this order.",
      });
    }
    case "preparing":
      return orderActions("preparing", orderIdInput, undefined, { from: ["accepted", "preparing"] });
    case "ready": {
      const riderProvided = body.riderId !== undefined && body.riderId !== null;
      const riderId = riderProvided ? getInt(body, "riderId") : null;
      if (riderProvided && (!riderId || Number.isNaN(riderId))) {
        return NextResponse.json({ ok: false, error: "Pick a rider first" }, { status: 400 });
      }
      if (riderId) {
        const [rider] = await db.select().from(riders).where(eq(riders.id, riderId));
        if (!rider) return NextResponse.json({ ok: false, error: "Rider not found" }, { status: 404 });
      }
      return orderActions("ready", orderIdInput, () => (riderId ? { riderId } : {}), {
        from: ["accepted", "preparing"],
      });
    }
    case "pickup":
      return orderActions("on_the_way", orderIdInput, undefined, { from: ["ready"] });
    case "deliver": {
      const result = await orderActions("delivered", orderIdInput, undefined, { from: ["on_the_way"] });
      if (result.status >= 400) return result;
      await settleIfDone(orderIdInput);
      return ok();
    }
    case "markPaid": {
      /* The vendor confirms they received the customer's M-Pesa or cash. */
      const [o] = await db.select().from(orders).where(eq(orders.id, orderIdInput));
      if (!o || o.storeId !== store.id) {
        return NextResponse.json({ ok: false, error: "Order not found" }, { status: 404 });
      }
      if (["cancelled", "rejected", "delivered"].includes(o.status)) {
        return NextResponse.json({ ok: false, error: "This order can no longer be changed." }, { status: 409 });
      }
      if (o.paymentStatus !== "paid") {
        await db
          .update(orders)
          .set({ paymentStatus: "paid", updatedAt: new Date() })
          .where(eq(orders.id, orderIdInput));

        /* Mirror the confirmation in the payment ledger: close the row that
           checkout opened, or record one if it never existed. */
        const pendingPayments = await db
          .select()
          .from(orderPayments)
          .where(and(eq(orderPayments.orderId, orderIdInput), eq(orderPayments.status, "pending")));
        if (pendingPayments.length) {
          await db
            .update(orderPayments)
            .set({
              status: "paid",
              updatedAt: new Date(),
              /* the vendor checked their own M-Pesa statement */
              verification: "vendor_confirmed",
              confirmedBy: authUser.id,
              confirmedAt: new Date(),
            })
            .where(eq(orderPayments.id, pendingPayments[0].id));
        } else {
          await db.insert(orderPayments).values({
            orderId: orderIdInput,
            provider: "mpesa",
            method: "manual",
            amount: o.total,
            status: "paid",
            verification: "vendor_confirmed",
            confirmedBy: authUser.id,
            confirmedAt: new Date(),
          });
        }
      }
      await settleIfDone(orderIdInput);
      return ok();
    }
    case "reject":
      return orderActions("rejected", orderIdInput, undefined, { from: ["placed"] });
    default:
      return null;
  }
}
