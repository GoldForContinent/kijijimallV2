import { notFound } from "next/navigation";
import { privatePageMetadata } from "@/lib/seo";
import Link from "next/link";
import { ArrowLeft, ShieldCheck, Lock } from "lucide-react";
import { db } from "@/db";
import { orders, stores, riders } from "@/db/schema";
import { eq } from "drizzle-orm";
import { OrderTimeline } from "@/components/OrderTimeline";
import { OrderTracker } from "@/components/OrderTracker";
import { Notice } from "@/components/ui";
import { ksh, STATUS_META } from "@/lib/utils";
import { canSeeOrder } from "@/lib/orderAccess";
import { storePaymentDetails } from "@/lib/storePayment";

export const dynamic = "force-dynamic";

export const metadata = privatePageMetadata("Order details");

export default async function OrderPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ new?: string; t?: string }>;
}) {
  const { id } = await params;
  const { new: isNew, t: token } = await searchParams;
  const numId = Number(id);
  if (!Number.isInteger(numId)) notFound();

  const [order] = await db.select().from(orders).where(eq(orders.id, numId)).$dynamic();
  if (!order) notFound();

  /* Order ids are sequential. Without the tracking token (or a matching
     session / admin / rider) show only the status — never the address,
     phone, items or delivery code. */
  const authorized = await canSeeOrder(order, token);

  const [store] = await db.select().from(stores).where(eq(stores.id, order.storeId));
  const paymentDetails = store ? storePaymentDetails(store) : null;
  const meta = STATUS_META[order.status] ?? STATUS_META.placed;

  if (!authorized) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16">
        <div className="card p-7 text-center">
          <Lock className="mx-auto h-9 w-9" style={{ color: "var(--km-primary)" }} />
          <h1 className="font-display mt-3 text-xl font-extrabold">{order.orderNo}</h1>
          <p className="mt-1 text-sm text-quiet">
            {store?.name ?? "Store"} ·{" "}
            <span className={`rounded-full px-2.5 py-1 text-[11px] font-extrabold ${meta.tone}`}>{meta.label}</span>
          </p>
          <p className="mt-4 text-sm leading-relaxed text-quiet">
            Delivery details are private. Open the tracking link you received when the order was placed, or sign in
            with the account that placed it.
          </p>
          <Link
            href="/orders"
            className="tap mt-5 inline-flex items-center gap-1 text-sm font-extrabold underline decoration-2 underline-offset-2"
            style={{ color: "var(--km-primary)" }}
          >
            <ArrowLeft className="h-4 w-4" /> My orders
          </Link>
        </div>
      </div>
    );
  }

  const rider = order.riderId
    ? (await db.select().from(riders).where(eq(riders.id, order.riderId)))[0] ?? null
    : null;

  const data = {
    id: order.id,
    orderNo: order.orderNo,
    status: order.status,
    flowType: order.flowType,
    items: order.items,
    subtotal: order.subtotal,
    deliveryFee: order.deliveryFee,
    total: order.total,
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    address: order.address ?? "",
    notes: order.notes ?? "",
    deliveryOtp: order.deliveryOtp,
    createdAt: order.createdAt.toISOString(),
    statusLog: order.statusLog,
    store: store
      ? { name: store.name, slug: store.slug, phone: store.phone ?? "", isVerified: store.isVerified }
      : { name: "Store", slug: "", phone: "", isVerified: false },
    rider: rider ? { name: rider.name, phone: rider.phone } : null,
  };

  return (
    <div className="mx-auto max-w-2xl px-4">
      <Link
        href="/orders"
        className="mt-6 inline-flex items-center gap-1.5 text-sm font-bold text-quiet transition hover:text-body"
      >
        <ArrowLeft className="h-4 w-4" /> All orders
      </Link>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-quiet">
            {data.store.name} ·{" "}
            {new Date(data.createdAt).toLocaleString("en-KE", {
              day: "numeric",
              month: "short",
              hour: "2-digit",
              minute: "2-digit",
            })}
          </p>
          <h1 className="font-display price mt-1 text-2xl font-extrabold tracking-tight md:text-3xl">
            {order.orderNo}
          </h1>
        </div>
        <span className={`rounded-full px-3.5 py-1.5 text-xs font-extrabold ${meta.tone}`}>{meta.label}</span>
      </div>

      <OrderTimeline initial={data} isNew={isNew === "1"} token={token} />

      <div className="card mt-4 p-5 text-sm">
        <div className="flex justify-between">
          <span className="text-quiet">Items</span>
          <span className="price font-bold">{ksh(order.subtotal)}</span>
        </div>
        <div className="mt-1.5 flex justify-between">
          <span className="text-quiet">Delivery fee</span>
          <span className="price font-bold">{ksh(order.deliveryFee)}</span>
        </div>
        <div className="font-display mt-3 flex items-baseline justify-between border-t border-edge pt-3 text-base font-extrabold">
          <span>Total</span>
          <span className="price text-lg">{ksh(order.total)}</span>
        </div>
        <p className="mt-3 text-[11px] leading-relaxed text-quiet">
          {order.paymentMethod === "cod"
            ? "Pay on delivery"
            : `${paymentDetails?.label ?? "Payment"} ${order.paymentStatus === "paid" ? "paid" : "pending"} · ${paymentDetails?.payTo ?? "Payment details not set"}`}
          {order.paymentReference ? ` · Code ${order.paymentReference}` : ""}
          {" · "}Deliver to: {order.address}
        </p>
      </div>

      {order.riderId && (order.status === "on_the_way" || order.status === "delivered") && (
        <OrderTracker orderId={order.id} token={token} />
      )}

      <Notice icon={<ShieldCheck className="h-4 w-4" />} className="mt-4 mb-6">
        Only accept delivery when your rider enters the <strong>6-digit code</strong> shown above. This keeps your
        order with the right hands, every time.
      </Notice>
    </div>
  );
}
