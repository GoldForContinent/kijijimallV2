"use client";

import { useEffect, useState } from "react";
import {
  Bell,
  ChefHat,
  Clock,
  Flame,
  SlidersHorizontal,
  CircleDollarSign,
  Plus,
  Check,
  X,
  Pencil,
  Timer,
  PauseCircle,
  PlayCircle,
  ListPlus,
  ChevronUp,
  ChevronDown,
} from "lucide-react";
import { cn, ksh } from "@/lib/utils";
import { Button, Card, EmptyState, Field, Toast, inputCls } from "@/components/ui";
import { VendorShell, StatusPill, OrderItems, NewOrderAlert } from "./VendorShell";
import { StoreSettings } from "./StoreSettings";
import type { VData, VOrder, VProduct, Act } from "./shared";
import { useVendorData } from "./shared";
import { KitchenRail } from "./menu/KitchenRail";
import { MenuTab } from "./menu/MenuTab";
import { SectionsTab } from "./menu/SectionsTab";
import { SpecialsTab } from "./menu/SpecialsTab";

/* ==========================================================================
   MENU DASHBOARD — restaurants, cafés, kibandas, caterers, home cooks.

   The mental model is a *kitchen line*, not a shelf. Food is cooked to order,
   stocks don't run out mid-service, and the binding constraint is time. So the
   home tab is a ticket rail you work left-to-right, dishes are organised as
   courses with add-ons, and there's a one-tap busy mode for when the pass is
   slammed.
   ========================================================================== */

type Vendor = ReturnType<typeof useVendorData>;

const PREP_PRESETS = [15, 25, 40, 60];

export function MenuDashboard({ vendor }: { vendor: Vendor }) {
  const { data, err, act, sound, setSound, placed, showAlert, ack } = vendor;
  const [tab, setTab] = useState("rail");

  const d = data!;
  const cooking = d.orders.filter((o) => ["placed", "accepted", "preparing"].includes(o.status));
  const serving = d.orders.filter((o) => ["ready", "on_the_way"].includes(o.status));
  const done = d.orders.filter((o) => !["placed", "accepted", "preparing", "ready", "on_the_way"].includes(o.status));

  const tabs = [
    { key: "rail", label: "Kitchen rail", icon: <ChefHat className="h-4 w-4" />, badge: cooking.length },
    { key: "menu", label: "Menu", icon: <ListPlus className="h-4 w-4" /> },
    { key: "sections", label: "Sections", icon: <SlidersHorizontal className="h-4 w-4" /> },
    { key: "deals", label: "Specials", icon: <Flame className="h-4 w-4" /> },
    { key: "settings", label: "Service", icon: <Timer className="h-4 w-4" /> },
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
      blurb="Work through orders from left to right. Accept, cook, and hand off. Turn on busy mode when the kitchen is backed up."
      stats={[
        { icon: <ChefHat className="h-4 w-4" />, label: "On the pass", value: String(cooking.length), hot: cooking.length > 0 },
        { icon: <CircleDollarSign className="h-4 w-4" />, label: "Today's takings", value: ksh(d.today.revenue) },
        { icon: <Clock className="h-4 w-4" />, label: "Prep time", value: `${d.store.prepMinutes} min` },
        { icon: <Flame className="h-4 w-4" />, label: "Dishes sold today", value: String(d.today.unitsSold) },
      ]}
      alert={
        placed && showAlert ? (
          <NewOrderAlert
            order={placed}
            acceptLabel="Start cooking"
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
      {tab === "rail" && <KitchenRail cooking={cooking} serving={serving} done={done} riders={d.riders} act={act} />}
      {tab === "menu" && <MenuTab data={d} act={act} />}
      {tab === "sections" && <SectionsTab data={d} act={act} />}
      {tab === "deals" && <SpecialsTab data={d} act={act} />}
      {tab === "settings" && <StoreSettings store={d.store} storeSlug={d.store.slug} act={act} />}
    </VendorShell>
  );
}

/* ---------------- kitchen rail ---------------- */

