import Link from "next/link";
import { privatePageMetadata } from "@/lib/seo";
import { ArrowRight, ClipboardList } from "lucide-react";
import { db } from "@/db";
import { orders, stores } from "@/db/schema";
import { and, desc, eq } from "drizzle-orm";
import { getSessionUser } from "@/lib/session";
import { normalisePhone } from "@/lib/auth";
import { ksh, STATUS_META, timeAgo } from "@/lib/utils";
import { PhoneLookup } from "@/components/PhoneLookup";
import { Button, EmptyState } from "@/components/ui";
import { PageHero } from "@/components/PageHero";

export const dynamic = "force-dynamic";

export const metadata = privatePageMetadata("My orders");

export default async function OrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ phone?: string }>;
}) {
  const { phone } = await searchParams;
  const user = await getSessionUser();
  const ownPhone = user?.phone ? normalisePhone(user.phone) : "";
  const requested = normalisePhone(phone ?? "");
  /* A phone lookup only ever resolves to the signed-in account's own number.
     Admins may search any number. Guests must use their tracking link. */
  const lookupPhone =
    user?.role === "admin"
      ? requested || ownPhone
      : ownPhone && (!requested || requested === ownPhone)
        ? ownPhone
        : "";

  const rows = lookupPhone
    ? await db
        .select({
          id: orders.id,
          orderNo: orders.orderNo,
          total: orders.total,
          status: orders.status,
          createdAt: orders.createdAt,
          storeName: stores.name,
        })
        .from(orders)
        .innerJoin(stores, eq(orders.storeId, stores.id))
        .where(eq(orders.customerPhone, lookupPhone))
        .orderBy(desc(orders.createdAt))
        .limit(20)
        .$dynamic()
    : [];

  return (
    <div className="mx-auto max-w-2xl px-4">
      <PageHero
        className="mt-5"
        eyebrow="Your history"
        icon={<ClipboardList className="h-3 w-3" />}
        title="My orders"
        sub={
          user?.role === "customer"
            ? "Everything you've ordered, live from the mtaani."
            : "Find your orders by the phone number you ordered with."
        }
        meta={
          rows.length > 0
            ? [{ icon: <ClipboardList className="h-3.5 w-3.5" />, label: `${rows.length} recent` }]
            : undefined
        }
      />

      {user?.role === "admin" && !phone && (
        <div className="mt-5">
          <PhoneLookup />
        </div>
      )}

      {!lookupPhone ? (
        <EmptyState
          className="mt-8"
          icon={<ClipboardList className="h-6 w-6" />}
          title="Sign in to see your order history"
          sub="Or open the tracking link you received when you placed the order."
        />
      ) : rows.length === 0 ? (
        <EmptyState
          className="mt-8"
          icon={<ClipboardList className="h-6 w-6" />}
          title={`No orders for ${lookupPhone}`}
          sub="Once you place an order it'll show up here with live status."
          action={
            <Button href="/#stores" variant="ink">
              Place your first order
            </Button>
          }
        />
      ) : (
        <ul className="mt-6 space-y-3">
          {rows.map((o) => {
            const meta = STATUS_META[o.status] ?? STATUS_META.placed;
            return (
              <li key={o.id}>
                <Link
                  href={`/order/${o.id}`}
                  className="card card-hover tap group flex items-center justify-between gap-3 p-4"
                >
                  <div className="min-w-0">
                    <p className="price text-sm font-extrabold">{o.orderNo}</p>
                    <p className="mt-0.5 truncate text-xs text-quiet">
                      {o.storeName} · {timeAgo(o.createdAt)}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <span className="price text-sm font-extrabold">{ksh(o.total)}</span>
                    <span className={`rounded-full px-2.5 py-1 text-[11px] font-extrabold ${meta.tone}`}>
                      {meta.label}
                    </span>
                    <ArrowRight className="h-4 w-4 text-faint transition group-hover:translate-x-0.5 group-hover:text-body" />
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      <p className="mt-7 mb-4 text-xs text-quiet">
        Ordered as a guest? Use the tracking link from your order confirmation. It opens the order without an
        account.
      </p>
    </div>
  );
}
