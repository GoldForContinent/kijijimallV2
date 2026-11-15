"use client";

import { useState, useEffect, useMemo } from "react";
import { LayoutDashboard, ClipboardList, Bike, Receipt, BadgeCheck, Stethoscope, Layers, Flame, Boxes, Palette, Home, Search, Check, X, AlertTriangle, Clock, Phone, MessageCircle, Eye, RefreshCw, ShieldCheck, TrendingUp, MapPin, Plus, Trash2, Star, ChevronRight, ChevronDown, DollarSign, Inbox, Store as StoreIcon, CheckCircle2, XCircle, AlertCircle, CreditCard, Building, ChefHat, RotateCcw, CalendarCheck, Timer, Download, FileText, Users, HandCoins } from "lucide-react";
import { cn, ksh, timeAgo } from "@/lib/utils";
import { useKeyboardShortcuts } from "@/lib/keyboard";
import { Button, Card, Chip, EmptyState, Field, Notice, Skeleton, SkeletonCircle, SkeletonText, inputCls } from "@/components/ui";
import type { AData, AStore, AHousing, AViewingRequest, AKitchenOrder, AOrder, AConsultation, AListing, ARider } from "./adminTypes";
import { Tile, PanelHead, Input, ColorInput, IconBtn } from "./adminShared";


export function OrdersTab({
  data,
  act,
  page,
  setPage,
  pagination,
  dateFrom,
  setDateFrom,
  dateTo,
  setDateTo,
}: {
  data: AData;
  act: (a: string, p?: Record<string, unknown>) => Promise<boolean>;
  page: number;
  setPage: (p: number) => void;
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
  dateFrom: string;
  setDateFrom: (v: string) => void;
  dateTo: string;
  setDateTo: (v: string) => void;
}) {
  const [filter, setFilter] = useState("all");
  const [flowFilter, setFlowFilter] = useState("all");
  const [zoneFilter, setZoneFilter] = useState("all");
  const [riderFilter, setRiderFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [inspectId, setInspectId] = useState<number | null>(null);
  const [overrideModal, setOverrideModal] = useState<AOrder | null>(null);
  const [overrideReason, setOverrideReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [bulkStatus, setBulkStatus] = useState<"accepted" | "preparing" | "ready" | "on_the_way" | "delivered" | "cancelled">("ready");

  useKeyboardShortcuts({
    onCloseModal: () => {
      setInspectId(null);
      setOverrideModal(null);
    },
  });

  const toggleSelect = (id: number, checked: boolean) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  };

  const handleBulkApply = async () => {
    if (selected.size === 0) return;
    setBusy(true);
    for (const id of selected) {
      await act("orderStatus", { id, status: bulkStatus, note: `Bulk status change to ${bulkStatus}` });
    }
    setSelected(new Set());
    setBusy(false);
  };

  const list = data.orders.filter((o) => {
    if (filter !== "all" && o.status !== filter) return false;
    if (flowFilter !== "all" && o.flowType !== flowFilter) return false;
    if (zoneFilter !== "all" && String(o.zoneId) !== zoneFilter) return false;
    if (riderFilter === "unassigned" && o.riderId) return false;
    if (riderFilter !== "all" && riderFilter !== "unassigned" && String(o.riderId) !== riderFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      const matchNo = o.orderNo.toLowerCase().includes(q);
      const matchCust = o.customerName.toLowerCase().includes(q) || o.customerPhone.includes(q);
      const matchStore = o.storeName.toLowerCase().includes(q);
      if (!matchNo && !matchCust && !matchStore) return false;
    }
    return true;
  });

  const selectAll = (checked: boolean) => {
    setSelected(checked ? new Set(list.map((o) => o.id)) : new Set());
  };

  const statuses = ["all", "placed", "accepted", "preparing", "ready", "on_the_way", "delivered", "cancelled", "rejected"];
  const flows = ["all", "shop", "menu", "reorder", "pharmacy"];

  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PanelHead
          title="Order Exceptions & Dispatch Desk"
          sub="Live order state machine across all 6 flows. Manage rider assignments and emergency OTP delivery overrides."
        />
        <div className="flex flex-wrap items-center gap-2">
          {/* Flow filter */}
          <select
            value={flowFilter}
            onChange={(e) => setFlowFilter(e.target.value)}
            className="rounded-full border border-edge bg-surface2 px-3 py-1.5 text-xs font-bold outline-none"
          >
            {flows.map((f) => (
              <option key={f} value={f}>
                {f === "all" ? "All Flows" : `${f.toUpperCase()} Flow`}
              </option>
            ))}
          </select>
          {/* Status filter */}
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className="rounded-full border border-edge bg-surface2 px-3 py-1.5 text-xs font-bold outline-none"
          >
            {statuses.map((s) => (
              <option key={s} value={s}>
                {s === "all" ? "All Statuses" : s.replace("_", " ").toUpperCase()}
              </option>
            ))}
          </select>
          {/* Date range filter */}
          <div className="flex items-center gap-2">
            <label className="text-[10px] font-bold text-quiet whitespace-nowrap">From</label>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setPage(1);
              }}
              className="rounded-full border border-edge bg-surface2 px-3 py-1.5 text-[10px] font-bold outline-none"
            />
            <label className="text-[10px] font-bold text-quiet whitespace-nowrap">To</label>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value);
                setPage(1);
              }}
              className="rounded-full border border-edge bg-surface2 px-3 py-1.5 text-[10px] font-bold outline-none"
            />
            <button
              onClick={() => {
                setDateFrom("");
                setDateTo("");
                setPage(1);
              }}
              className="rounded-full border border-edge bg-surface2 px-3 py-1.5 text-[10px] font-bold text-quiet hover:bg-mist/50"
            >
              Clear
            </button>
          </div>
          <button
            onClick={() => {
              const url = new URL("/api/admin", window.location.origin);
              url.searchParams.set("export", "csv");
              if (dateFrom) url.searchParams.set("dateFrom", dateFrom);
              if (dateTo) url.searchParams.set("dateTo", dateTo);
              window.location.href = url.toString();
            }}
            className="tap flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-[10px] font-bold text-amber-700 hover:bg-amber-100 dark:border-amber-500/20 dark:bg-amber-500/5 dark:text-amber-400"
          >
            <Download className="h-3 w-3" /> Export CSV
          </button>
        </div>
      </div>

      {/* Search bar */}
      <div className="mt-3.5 flex items-center gap-2 rounded-full border border-edge bg-surface2 px-3.5 py-1.5">
        <Search className="h-4 w-4 text-faint" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by Order # (e.g. KM-8219), customer phone, or store nameâ€¦"
          className="w-full bg-transparent text-xs font-medium outline-none placeholder:text-faint"
        />
        {search && (
          <button onClick={() => setSearch("")} className="text-xs text-faint hover:text-body">
            Clear
          </button>
        )}
      </div>

      {/* Order List */}
      <div className="mt-4 divide-y divide-edge">
        {list.map((o) => {
          const isInspected = inspectId === o.id;
          const isSelected = selected.has(o.id);
          return (
            <div key={o.id} className="py-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <input
                  type="checkbox"
                  checked={isSelected}
                  onChange={(e) => toggleSelect(o.id, e.target.checked)}
                  className="h-4 w-4 rounded border border-edge bg-surface2 text-emerald-600 focus:ring-emerald-500"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="price font-extrabold text-sm">{o.orderNo}</span>
                    <span className="rounded-full bg-mist px-2 py-0.5 text-[10px] font-bold text-quiet uppercase">
                      {o.flowType}
                    </span>
                    <span className="text-xs text-quiet font-medium">Â· {timeAgo(o.createdAt)}</span>
                  </div>
                  <p className="mt-0.5 text-xs text-body">
                    <span className="font-bold">{o.storeName}</span>
                    <span className="text-quiet"> â†’ {o.customerName} ({o.customerPhone})</span>
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <span
                    className={cn(
                      "rounded-full px-2.5 py-1 text-[11px] font-extrabold",
                      o.status === "delivered"
                        ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                        : o.status === "placed"
                        ? "bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300"
                        : o.status === "cancelled" || o.status === "rejected"
                        ? "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300"
                        : "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300"
                    )}
                  >
                    {o.status.replace("_", " ")}
                  </span>
                  <span className="rounded-full bg-mist px-2 py-0.5 text-[10px] font-bold text-quiet uppercase">
                    {o.paymentMethod}
                  </span>
                  <span className="price font-extrabold text-sm">{ksh(o.total)}</span>
                  <Button
                    onClick={() => setInspectId(isInspected ? null : o.id)}
                    variant="outline"
                    size="sm"
                    className="!py-1 !text-[11px]"
                  >
                    {isInspected ? "Collapse" : "Inspect"}
                  </Button>
                </div>
              </div>

              {/* Collapsed Inspector Card */}
              {isInspected && (
                <div className="mt-3 rounded-(--radius-md) border border-edge bg-surface2 p-4 text-xs">
                  <div className="grid gap-4 md:grid-cols-2">
                    <div>
                      <p className="font-extrabold uppercase tracking-wider text-quiet text-[10px]">Customer & Destination</p>
                      <p className="mt-1 font-bold text-body">{o.customerName} Â· {o.customerPhone}</p>
                      <p className="text-quiet mt-0.5">{o.address || "No gate address provided"}</p>
                      {o.notes && <p className="mt-1 text-quiet italic">Note: â€œ{o.notes}â€</p>}

                      <p className="mt-3 font-extrabold uppercase tracking-wider text-quiet text-[10px]">
                        Rider & Logistics
                      </p>
                      <p className="mt-1 text-body">
                        {o.riderName ? (
                          <span className="font-bold">
                            Assigned to: {o.riderName} ({o.riderPhone})
                          </span>
                        ) : (
                          <span className="text-amber-600 font-semibold dark:text-amber-400">
                            No rider dispatched yet
                          </span>
                        )}
                      </p>
                      {/* Rider assignment picker */}
                      <div className="mt-2 flex items-center gap-2">
                        <select
                          id={`rider-select-${o.id}`}
                          aria-label="Assign rider"
                          defaultValue={o.riderId ?? ""}
                          className="rounded-full border border-edge bg-surface px-3 py-1 text-xs font-bold outline-none"
                        >
                          <option value="">Select rider to assignâ€¦</option>
                          {data.riders.map((r) => (
                            <option key={r.id} value={r.id}>
                              {r.name} ({r.zoneName}) - {r.activeJobs} jobs
                            </option>
                          ))}
                        </select>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            const sel = document.getElementById(`rider-select-${o.id}`) as HTMLSelectElement;
                            if (sel && sel.value) {
                              act("orderAssignRider", { id: o.id, riderId: Number(sel.value) });
                            }
                          }}
                        >
                          Assign Rider
                        </Button>
                      </div>

                      <div className="mt-3 rounded-(--radius-sm) bg-surface p-2.5 border border-edge">
                        <p className="text-[10px] font-extrabold uppercase tracking-wider text-quiet">
                          Security Handshake (OTP)
                        </p>
                        <p className="mt-1 font-mono text-sm font-extrabold tracking-widest text-(--km-primary)">
                          {o.deliveryOtp}
                        </p>
                        <p className="text-[10px] text-quiet">Customer shares this code with rider at delivery.</p>
                      </div>
                    </div>

                    <div>
                      <p className="font-extrabold uppercase tracking-wider text-quiet text-[10px]">Itemized Basket</p>
                      <ul className="mt-1.5 space-y-1">
                        {o.items.map((item, idx) => (
                          <li key={idx} className="flex justify-between items-center text-xs">
                            <span>
                              <span className="font-bold">{item.qty}x</span> {item.name}
                              {item.options && <span className="text-quiet text-[11px]"> ({item.options})</span>}
                            </span>
                            <span className="price font-bold">{ksh(item.price * item.qty)}</span>
                          </li>
                        ))}
                      </ul>
                      <div className="mt-2 border-t border-edge pt-2 space-y-0.5 text-right text-xs">
                        <p className="text-quiet">Subtotal: {ksh(o.subtotal)}</p>
                        <p className="text-quiet">Boda Delivery Fee: {ksh(o.deliveryFee)}</p>
                        <p className="font-extrabold text-sm text-body">Total: {ksh(o.total)}</p>
                      </div>

                      {/* Timeline status log */}
                      <p className="mt-3 font-extrabold uppercase tracking-wider text-quiet text-[10px]">Status Audit Log</p>
                      <ul className="mt-1 space-y-1 max-h-24 overflow-y-auto pr-1">
                        {o.statusLog.map((log, idx) => (
                          <li key={idx} className="text-[11px] text-quiet flex justify-between">
                            <span className="font-medium text-body">
                              {log.status}: {log.note || "No note"}
                            </span>
                            <span className="shrink-0 ml-2">{timeAgo(log.at)}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  {/* Operational actions bar */}
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-edge pt-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-quiet mr-1">
                        Transition:
                      </span>
                      {o.status === "placed" && (
                        <Button size="sm" onClick={() => act("orderStatus", { id: o.id, status: "accepted" })}>
                          Accept Order
                        </Button>
                      )}
                      {o.status === "accepted" && (
                        <Button size="sm" onClick={() => act("orderStatus", { id: o.id, status: "preparing" })}>
                          Mark Preparing
                        </Button>
                      )}
                      {o.status === "preparing" && (
                        <Button size="sm" onClick={() => act("orderStatus", { id: o.id, status: "ready" })}>
                          Mark Ready for Boda
                        </Button>
                      )}
                      {o.status === "ready" && (
                        <Button size="sm" onClick={() => act("orderStatus", { id: o.id, status: "on_the_way" })}>
                          Dispatch (On The Way)
                        </Button>
                      )}
                      {o.status !== "delivered" && o.status !== "cancelled" && o.status !== "rejected" && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="!text-rose-600"
                          onClick={() => act("orderStatus", { id: o.id, status: "cancelled", note: "Cancelled by Admin" })}
                        >
                          Cancel Order
                        </Button>
                      )}
                    </div>

                    {/* Emergency OTP Override Trigger */}
                    {o.status !== "delivered" && o.status !== "cancelled" && o.status !== "rejected" && (
                      <Button
                        size="sm"
                        variant="ink"
                        className="bg-amber-600 hover:bg-amber-700 !text-white"
                        onClick={() => {
                          setOverrideModal(o);
                          setOverrideReason("");
                        }}
                      >
                        <AlertTriangle className="h-3.5 w-3.5" /> Emergency OTP Override
                      </Button>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}
        {list.length === 0 && <EmptyState className="my-6" title="No orders match" sub="Try adjusting your filters or search query." />}
      </div>

      {/* Pagination */}
      {pagination && pagination.totalPages > 1 && (
        <div className="mt-5 flex items-center justify-between gap-2 px-2">
          <button
            onClick={() => setPage(Math.max(1, page - 1))}
            disabled={page === 1}
            className="tap rounded-full border border-edge bg-surface px-3 py-1.5 text-xs font-bold disabled:opacity-50"
          >
            â† Prev
          </button>
          <span className="text-xs font-bold text-quiet">
            Page {page} of {pagination.totalPages} &nbsp;Â·&nbsp; {pagination.total} total orders
          </span>
          <button
            onClick={() => setPage(Math.min(pagination.totalPages, page + 1))}
            disabled={page === pagination.totalPages}
            className="tap rounded-full border border-edge bg-surface px-3 py-1.5 text-xs font-bold disabled:opacity-50"
          >
            Next â†’
          </button>
        </div>
      )}

      {/* Emergency OTP Override Modal */}
      {overrideModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-(--radius-lg) border border-edge bg-surface p-5 shadow-2xl">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400">
                <AlertTriangle className="h-5 w-5" />
                <h3 className="font-display text-base font-extrabold text-body">Emergency Delivery Override</h3>
              </div>
              <button onClick={() => setOverrideModal(null)} className="text-quiet hover:text-body">
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-2 text-xs text-quiet leading-relaxed">
              Use this when customer phone is offline, battery died, or SMS OTP failed to deliver at the gate. This marks{" "}
              <strong className="text-body">{overrideModal.orderNo}</strong> as Delivered and records your justification in the tamper-evident audit log.
            </p>

            <div className="mt-3 space-y-2">
              <label className="block text-[10px] font-extrabold uppercase tracking-wider text-quiet">
                Authorized Override Justification
              </label>
              <textarea
                value={overrideReason}
                onChange={(e) => setOverrideReason(e.target.value)}
                placeholder="e.g. Verified customer ID and physical handoff via rider call. Customer phone dead."
                rows={3}
                className="admin-in text-xs w-full"
              />
            </div>

            <div className="mt-4 flex gap-2">
              <Button
                variant="ink"
                full
                disabled={busy || overrideReason.trim().length < 3}
                className="bg-amber-600 hover:bg-amber-700 !text-white"
                onClick={async () => {
                  setBusy(true);
                  const ok = await act("orderOverrideOtp", { id: overrideModal.id, reason: overrideReason.trim() });
                  setBusy(false);
                  if (ok) setOverrideModal(null);
                }}
              >
                {busy ? "Authorizingâ€¦" : "Authorize & Mark Delivered"}
              </Button>
              <Button variant="outline" onClick={() => setOverrideModal(null)}>
                Cancel
              </Button>
            </div>
          </div>
        </div>
      )}
      {selected.size > 0 && (
        <div className="mt-4 p-3 rounded-(--radius-md) border border-amber-200 bg-amber-50/40 dark:border-amber-500/20 dark:bg-amber-500/5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-quite">
              {selected.size} order{selected.size > 1 ? "s" : ""} selected
            </span>
            <div className="flex items-center gap-2">
              <select
                value={bulkStatus}
                onChange={(e) => setBulkStatus(e.target.value as typeof bulkStatus)}
                className="rounded-full border border-edge bg-surface2 px-3 py-1.5 text-[10px] font-bold outline-none"
              >
                {["accepted", "preparing", "ready", "on_the_way", "delivered", "cancelled"].map((s) => (
                  <option key={s} value={s}>
                    {s.replace("_", " ").toUpperCase()}
                  </option>
                ))}
              </select>
              <Button onClick={handleBulkApply} disabled={busy} size="sm">
                {busy ? "Applyingâ€¦" : "Apply to selected"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </Card>
  );
}

/* ================= AUDIT LOG TAB ================= */



