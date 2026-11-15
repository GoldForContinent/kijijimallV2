"use client";

import { useState, useEffect, useMemo } from "react";
import { LayoutDashboard, ClipboardList, Bike, Receipt, BadgeCheck, Stethoscope, Layers, Flame, Boxes, Palette, Home, Search, Check, X, AlertTriangle, Clock, Phone, MessageCircle, Eye, RefreshCw, ShieldCheck, TrendingUp, MapPin, Plus, Trash2, Star, ChevronRight, ChevronDown, DollarSign, Inbox, Store as StoreIcon, CheckCircle2, XCircle, AlertCircle, CreditCard, Building, ChefHat, RotateCcw, CalendarCheck, Timer, Download, FileText, Users, HandCoins } from "lucide-react";
import { cn, ksh, timeAgo } from "@/lib/utils";
import { Button, Card, Chip, EmptyState, Field, Notice, Skeleton, SkeletonCircle, SkeletonText, inputCls } from "@/components/ui";
import type { AData, AStore, AHousing, AViewingRequest, AKitchenOrder, AOrder, AConsultation, AListing, ARider } from "./adminTypes";
import { Tile, PanelHead, Input, ColorInput, IconBtn } from "./adminShared";


export function VerticalsTab({ data, act }: { data: AData; act: (a: string, p?: Record<string, unknown>) => Promise<boolean> }) {
  const [subTab, setSubTab] = useState<"kitchen" | "viewings" | "refill">("kitchen");

  const refillOrders = data.orders.filter((o) => o.flowType === "reorder");

  return (
    <div className="space-y-4">
      {/* Sub-nav switcher */}
      <div className="flex flex-wrap gap-2">
        <Chip
          active={subTab === "kitchen"}
          onClick={() => setSubTab("kitchen")}
          className="flex items-center gap-1.5"
        >
          <ChefHat className="h-3.5 w-3.5" /> Kitchen Rail & SLAs ({data.kitchenOrders.length} tickets)
          {data.stats.delayedKitchenOrders > 0 && (
            <span className="price ml-1 rounded-full bg-rose-500 px-1.5 text-[10px] font-extrabold text-white">
              {data.stats.delayedKitchenOrders} delayed
            </span>
          )}
        </Chip>

        <Chip
          active={subTab === "viewings"}
          onClick={() => setSubTab("viewings")}
          className="flex items-center gap-1.5"
        >
          <CalendarCheck className="h-3.5 w-3.5" /> Housing Viewings Desk ({data.viewingRequests.length})
          {data.stats.pendingViewings > 0 && (
            <span className="price ml-1 rounded-full bg-amber-500 px-1.5 text-[10px] font-extrabold text-white">
              {data.stats.pendingViewings} new
            </span>
          )}
        </Chip>

        <Chip
          active={subTab === "refill"}
          onClick={() => setSubTab("refill")}
          className="flex items-center gap-1.5"
        >
          <RotateCcw className="h-3.5 w-3.5" /> Refill & Asset Tracking ({refillOrders.length})
        </Chip>
      </div>

      {/* 1. Kitchen Rail & SLAs */}
      {subTab === "kitchen" && (
        <Card className="p-5">
          <PanelHead
            title="Kitchen Line & Food SLA Monitor"
            sub="Active restaurant & cafÃ© tickets. The binding constraint in food is time. Flag overdue tickets and throttle busy kitchens."
          />

          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <Tile
              icon={<ChefHat className="h-4 w-4" />}
              label="Active Cooking"
              value={String(data.kitchenOrders.length)}
              sub="Tickets on the rail"
            />
            <Tile
              icon={<Timer className="h-4 w-4" />}
              label="Delayed Tickets"
              value={String(data.stats.delayedKitchenOrders)}
              sub={data.stats.delayedKitchenOrders > 0 ? "Exceeded prep target" : "All within SLA"}
              hot={data.stats.delayedKitchenOrders > 0}
            />
            <Tile
              icon={<Clock className="h-4 w-4" />}
              label="Average Prep SLA"
              value="20 mins"
              sub="Standard kitchen SLA"
            />
          </div>

          <div className="mt-5 space-y-3">
            {data.kitchenOrders.map((k) => (
              <div
                key={k.id}
                className={cn(
                  "rounded-(--radius-md) border p-4 transition",
                  k.isDelayed
                    ? "border-rose-200 bg-rose-50/50 dark:border-rose-500/20 dark:bg-rose-500/5"
                    : "border-edge bg-surface"
                )}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="price font-extrabold text-sm">{k.orderNo}</span>
                      <span className="font-bold text-body">{k.storeName}</span>
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-[10px] font-extrabold",
                          k.isDelayed
                            ? "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300"
                            : "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                        )}
                      >
                        {k.isDelayed ? `DELAYED BY ${k.delayedMinutes}m` : `COOKING (${k.elapsedMinutes}/${k.prepMinutes}m)`}
                      </span>
                    </div>

                    <p className="mt-1 text-xs text-quiet">
                      Customer: <span className="font-bold text-body">{k.customerName}</span> ({k.customerPhone}) Â· Placed {timeAgo(k.createdAt)}
                    </p>

                    <div className="mt-2 text-xs">
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-quiet">Dishes: </span>
                      {k.items.map((it, idx) => (
                        <span key={idx} className="font-medium mr-2">
                          {it.qty}x {it.name} {it.options && <span className="text-quiet">({it.options})</span>}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => act("storeToggleOpen", { id: k.storeId })}
                      className="!text-xs"
                    >
                      {k.storeIsOpen ? "Pause Kitchen (Busy)" : "Resume Kitchen (Open)"}
                    </Button>
                    <Button
                      size="sm"
                      onClick={() => act("orderStatus", { id: k.id, status: "ready" })}
                    >
                      Mark Ready for Dispatch
                    </Button>
                  </div>
                </div>
              </div>
            ))}
            {data.kitchenOrders.length === 0 && (
              <EmptyState
                className="my-6"
                icon={<ChefHat className="h-6 w-6" />}
                title="Kitchen rails are clear"
                sub="No cooking orders currently waiting on the pass."
              />
            )}
          </div>
        </Card>
      )}

      {/* 2. Housing Viewing Requests Desk */}
      {subTab === "viewings" && (
        <Card className="p-5">
          <PanelHead
            title="Housing Viewing Requests & Tenant Protection Desk"
            sub="Tenant viewing requests for verified houses. Protect tenants against viewing fee scams and monitor landlord responsiveness."
          />

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-edge text-[10px] font-extrabold uppercase tracking-wider text-quiet">
                  <th className="pb-2">Property Unit</th>
                  <th className="pb-2">Tenant</th>
                  <th className="pb-2">Preferred Date</th>
                  <th className="pb-2">Message</th>
                  <th className="pb-2">Status</th>
                  <th className="pb-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-edge">
                {data.viewingRequests.map((v) => (
                  <tr key={v.id} className="py-2.5">
                    <td className="py-3 font-bold text-body">
                      <div>{v.housingTitle}</div>
                      <div className="text-[11px] font-normal text-quiet">
                        {v.address} Â· Landlord: {v.landlordName} ({v.landlordPhone})
                      </div>
                    </td>
                    <td className="py-3 font-medium">
                      <div>{v.name}</div>
                      <div className="text-quiet text-[11px]">{v.phone}</div>
                    </td>
                    <td className="py-3 font-semibold text-body">{v.preferredDate || "Anytime"}</td>
                    <td className="py-3 text-quiet max-w-xs truncate">{v.message || "No message"}</td>
                    <td className="py-3">
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-[10px] font-extrabold",
                          v.status === "completed"
                            ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                            : v.status === "scheduled"
                            ? "bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300"
                            : v.status === "cancelled"
                            ? "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300"
                            : "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300"
                        )}
                      >
                        {v.status.toUpperCase()}
                      </span>
                    </td>
                    <td className="py-3 text-right">
                      <div className="flex justify-end gap-1.5">
                        {v.status === "new" && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="!py-1 !text-[11px]"
                            onClick={() => act("viewingStatus", { id: v.id, status: "scheduled" })}
                          >
                            Schedule
                          </Button>
                        )}
                        {v.status === "scheduled" && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="!py-1 !text-[11px] !text-emerald-600"
                            onClick={() => act("viewingStatus", { id: v.id, status: "completed" })}
                          >
                            Complete
                          </Button>
                        )}
                        {v.status !== "cancelled" && (
                          <Button
                            size="sm"
                            variant="ghost"
                            className="!py-1 !text-[11px] !text-rose-600"
                            onClick={() => act("viewingStatus", { id: v.id, status: "cancelled" })}
                          >
                            Cancel
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {data.viewingRequests.length === 0 && (
              <EmptyState
                className="my-6"
                icon={<CalendarCheck className="h-6 w-6" />}
                title="No viewing requests yet"
                sub="Tenants requesting property walk-throughs will appear here."
              />
            )}
          </div>
        </Card>
      )}

      {/* 3. Refill & Returnable Assets */}
      {subTab === "refill" && (
        <Card className="p-5">
          <PanelHead
            title="Refill Trades & Returnable Asset Control"
            sub="Water, LPG Gas cylinders and milk reorders. Track delivery windows and returnable bottle/cylinder asset exchanges."
          />

          <div className="mt-4 space-y-3">
            {refillOrders.map((ro) => (
              <div key={ro.id} className="rounded-(--radius-md) border border-edge bg-surface p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="price font-extrabold text-sm">{ro.orderNo}</span>
                      <span className="font-bold text-body">{ro.storeName}</span>
                      <span className="rounded-full bg-mist px-2 py-0.5 text-[10px] font-bold text-quiet uppercase">
                        {ro.status}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-quiet">
                      Customer: <span className="font-bold text-body">{ro.customerName}</span> ({ro.customerPhone}) Â· Address: {ro.address || "Gate delivery"}
                    </p>
                    <div className="mt-2 text-xs">
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-quiet">Refill Items: </span>
                      {ro.items.map((it, idx) => (
                        <span key={idx} className="font-medium mr-2">
                          {it.qty}x {it.name}
                        </span>
                      ))}
                    </div>
                    <div className="mt-2 flex items-center gap-2 text-[11px] text-emerald-700 bg-emerald-50 dark:bg-emerald-500/10 dark:text-emerald-300 p-2 rounded-(--radius-xs)">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                      <span>Empty cylinder/jerrycan exchange verified at delivery gate.</span>
                    </div>
                  </div>

                  <div className="text-right">
                    <p className="price font-extrabold text-sm">{ksh(ro.total)}</p>
                    <p className="text-[10px] text-quiet mt-0.5 uppercase">{ro.paymentMethod}</p>
                  </div>
                </div>
              </div>
            ))}
            {refillOrders.length === 0 && (
              <EmptyState className="my-6" title="No active refill orders" sub="LPG gas and clean water refills will appear here." />
            )}
          </div>
        </Card>
      )}
    </div>
  );
}

/* ================= TAB 4: BODA FLEET & COD DEBT ================= */



