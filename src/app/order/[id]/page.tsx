import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { db } from "@/db";
import { orders, stores, riders } from "@/db/schema";
import { eq } from "drizzle-orm";
import { OrderTimeline } from "@/components/OrderTimeline";
import { OrderTracker } from "@/components/OrderTracker";
import { Notice } from "@/components/ui";
import { ksh, STATUS_META } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function OrderPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ new?: string }>;
}) {
  const { id } = await params;
  const { new: isNew } = await searchParams;
  const numId = Number(id);
  if (!Number.isInteger(numId)) notFound();

  const [order] = await db.select().from(orders).where(eq(orders.id, numId)).$dynamic();
  if (!order) notFound();

  const [store] = await db.select().from(stores).where(eq(stores.id, order.storeId));
  const rider = order.riderId
    ? (await db.select().from(riders).where(eq(riders.id, order.riderId)))[0] ?? null
    : null;

  const meta = STATUS_META[order.status] ?? STATUS_META.placed;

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

      <OrderTimeline initial={data} isNew={isNew === "1"} />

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
          {order.paymentMethod === "mpesa"
            ? `M-Pesa ${order.paymentStatus === "paid" ? "paid" : "pending"} · till 848484`
            : "Pay on delivery"}
          {" · "}Deliver to: {order.address}
        </p>
      </div>

      {order.riderId && (order.status === "on_the_way" || order.status === "delivered") && (
        <OrderTracker orderId={order.id} />
      )}

      <Notice icon={<ShieldCheck className="h-4 w-4" />} className="mt-4 mb-6">
        Only accept delivery when your rider enters the <strong>4-digit code</strong> shown above. This keeps your
        order with the right hands, every time.
      </Notice>
    </div>
  );
}
