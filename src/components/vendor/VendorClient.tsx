"use client";

import { Loader2, BellOff } from "lucide-react";
import { Notice } from "@/components/ui";
import { useVendorData } from "./shared";
import { ShopDashboard } from "./ShopDashboard";
import { MenuDashboard } from "./MenuDashboard";
import { ReorderDashboard } from "./ReorderDashboard";
import { PharmacyDashboard } from "./PharmacyDashboard";
import { ListingsDashboard } from "./ListingsDashboard";
import { ServicesDashboard } from "./ServicesDashboard";

/* ==========================================================================
   Vendor console entry point.

   The whole point of the flow model: a minimart and a restaurant never see the
   same screen. This component reads the store's flow type off the payload and
   hands over to the dashboard that fits how that trade actually works.
   ========================================================================== */

export function VendorClient() {
  const vendor = useVendorData();

  if (!vendor.data) {
    return vendor.err ? (
      <Notice icon={<BellOff className="h-4 w-4" />} className="mt-6">
        {vendor.err}
      </Notice>
    ) : (
      <div className="mt-8 flex items-center gap-2.5 text-sm font-bold text-quiet">
        <Loader2 className="anim-spin h-4 w-4" /> Loading your store…
      </div>
    );
  }

  switch (vendor.data.store.flowType) {
    case "menu":
      return <MenuDashboard vendor={vendor} />;
    case "reorder":
      return <ReorderDashboard vendor={vendor} />;
    case "pharmacy":
      /* a chemist reviews requests before anything is dispensed — it is not
         a shop with a different label */
      return <PharmacyDashboard vendor={vendor} />;
    case "listing":
      /* both listing group (items: farm produce, livestock, marketplace
         seller) and services group (fundi, salon, laundry, tutoring) share
         flowType "listing" — distinguish by group */
      if (vendor.data.store.group === "services") {
        return <ServicesDashboard vendor={vendor} />;
      }
      return <ListingsDashboard vendor={vendor} />;
    default:
      /* shop and anything else catalogue-shaped share the inventory grid */
      return <ShopDashboard vendor={vendor} />;
  }
}
