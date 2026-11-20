"use client";

import { useState } from "react";
import {
  Bell,
  Package,
  Flame,
  SlidersHorizontal,
  CircleDollarSign,
  Plus,
  Search,
  Check,
  X,
  Pencil,
  Tag,
  LayoutGrid,
  ChevronUp,
  ChevronDown,
} from "lucide-react";
import { cn, ksh, hoursLeft, timeAgo } from "@/lib/utils";
import { Button, Card, EmptyState, Field, Toast, inputCls } from "@/components/ui";
import { VendorShell, StatusPill, OrderItems, NewOrderAlert } from "./VendorShell";
import { StoreSettings } from "./StoreSettings";
import type { VData, VOrder, VProduct, Act } from "./shared";
import { isActive } from "./shared";
import { useVendorData } from "./shared";
import { PackQueue } from "./shop/PackQueue";
import { ShelfTab } from "./shop/ShelfTab";
import { BulkPricesTab } from "./shop/BulkPricesTab";
import { SectionsTab } from "./shop/SectionsTab";
import { DealsTab } from "./shop/DealsTab";
import { SettlementsTab } from "./shop/SettlementsTab";

/* ==========================================================================
   SHOP DASHBOARD — minimarts, dukas, bakeries, butchers, hardware, pharmacy.

   The mental model is a *shelf*. Work is: keep stock counts true, keep prices
   right, fill orders fast. So the home tab is an inventory grid you can edit
   in place, and orders are a packing queue.
   ========================================================================== */

type Vendor = ReturnType<typeof useVendorData>;

export function ShopDashboard({ vendor }: { vendor: Vendor }) {
  const { data, err, act, sound, setSound, placed, showAlert, ack } = vendor;
  const [tab, setTab] = useState("pack");

  const d = data!;
  const toPack = d.orders.filter((o) => isActive(o.status));
  const lowStock = d.products.filter((p) => p.stock > 0 && p.stock <= 5);
  const outOfStock = d.products.filter((p) => p.stock <= 0);

  const tabs = [
    { key: "pack", label: "To pack", icon: <Bell className="h-4 w-4" />, badge: toPack.length },
    { key: "shelf", label: "Shelf", icon: <Package className="h-4 w-4" /> },
    { key: "prices", label: "Bulk prices", icon: <Tag className="h-4 w-4" /> },
    { key: "shelves", label: "Sections", icon: <LayoutGrid className="h-4 w-4" /> },
    { key: "deals", label: "Deals", icon: <Flame className="h-4 w-4" /> },
    { key: "settlements", label: "Fees & statement", icon: <CircleDollarSign className="h-4 w-4" />, badge: data?.feeBalance?.balance ? data.feeBalance.balance : 0 },
    { key: "settings", label: "Settings", icon: <SlidersHorizontal className="h-4 w-4" /> },
  ];

  return (
    <VendorShell
      data={d}
      err={err}
      tabs={tabs}
      tab={tab}
      setTab={setTab}
      sound={sound}
      setSound={setSound}
      blurb="Scan the shelf, keep counts honest, and pack orders as they land."
      stats={[
        { icon: <Bell className="h-4 w-4" />, label: "Orders to pack", value: String(toPack.length), hot: toPack.length > 0 },
        { icon: <CircleDollarSign className="h-4 w-4" />, label: "Today's sales", value: ksh(d.today.revenue) },
        { icon: <Package className="h-4 w-4" />, label: "Items sold today", value: String(d.today.unitsSold) },
        {
          icon: <Tag className="h-4 w-4" />,
          label: "Needs restocking",
          value: String(lowStock.length + outOfStock.length),
          hot: outOfStock.length > 0,
        },
      ]}
      alert={
        placed && showAlert ? (
          <NewOrderAlert
            order={placed}
            onAccept={async () => {
              const ok = await act("accept", { orderId: placed.id });
              if (ok) ack();
            }}
            onReject={async () => {
              await act("reject", { orderId: placed.id });
            }}
            onMarkPaid={async () => {
              await act("markPaid", { orderId: placed.id });
            }}
            onLater={ack}
          />
        ) : undefined
      }
    >
      {tab === "pack" && (
        <PackQueue data={d} act={act} />
      )}
      {tab === "shelf" && <ShelfTab data={d} act={act} />}
      {tab === "prices" && <BulkPricesTab data={d} act={act} />}
      {tab === "shelves" && <SectionsTab data={d} act={act} />}
      {tab === "deals" && <DealsTab data={d} act={act} />}
      {tab === "settlements" && <SettlementsTab data={d} />}
      {tab === "settings" && <StoreSettings store={d.store} storeSlug={d.store.slug} act={act} />}
    </VendorShell>
  );
}

/* ---------------- to pack ---------------- */

