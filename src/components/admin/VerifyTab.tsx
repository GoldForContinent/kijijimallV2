"use client";

import { useState, useEffect, useMemo } from "react";
import { LayoutDashboard, ClipboardList, Bike, Receipt, BadgeCheck, Stethoscope, Layers, Flame, Boxes, Palette, Home, Search, Check, X, AlertTriangle, Clock, Phone, MessageCircle, Eye, RefreshCw, ShieldCheck, TrendingUp, MapPin, Plus, Trash2, Star, ChevronRight, ChevronDown, DollarSign, Inbox, Store as StoreIcon, CheckCircle2, XCircle, AlertCircle, CreditCard, Building, ChefHat, RotateCcw, CalendarCheck, Timer, Download, FileText, Users, HandCoins } from "lucide-react";
import { cn, ksh, timeAgo } from "@/lib/utils";
import { Button, Card, Chip, EmptyState, Field, Notice, Skeleton, SkeletonCircle, SkeletonText, inputCls } from "@/components/ui";
import type { AData, AStore, AHousing, AViewingRequest, AKitchenOrder, AOrder, AConsultation, AListing, ARider } from "./adminTypes";
import { Tile, PanelHead, Input, ColorInput, IconBtn, StatusBadge, FilterPills } from "./adminShared";


export function VerifyTab({ data, act }: { data: AData; act: (a: string, p?: Record<string, unknown>) => Promise<boolean> }) {
  const [storeFilter, setStoreFilter] = useState<"pending" | "approved" | "rejected" | "all">("pending");
  const [houseFilter, setHouseFilter] = useState<"pending" | "verified" | "rejected" | "all">("pending");
  const [activeSegment, setActiveSegment] = useState<"stores" | "houses">("stores");

  const filteredStores = data.stores.filter((s) => {
    if (storeFilter === "all") return true;
    if (storeFilter === "pending") return !s.isVerified || s.status === "pending";
    return s.status === storeFilter;
  });

  const filteredHouses = data.housing.filter((h) => {
    if (houseFilter === "all") return true;
    return h.status === houseFilter;
  });

  return (
    <div className="space-y-4">
      {/* Segment Switcher */}
      <div className="flex gap-2">
        <Chip
          active={activeSegment === "stores"}
          onClick={() => setActiveSegment("stores")}
          className="flex items-center gap-1.5"
        >
          <StoreIcon className="h-3.5 w-3.5" /> Stores & Vendors ({data.stats.pendingStores} pending)
        </Chip>
        <Chip
          active={activeSegment === "houses"}
          onClick={() => setActiveSegment("houses")}
          className="flex items-center gap-1.5"
        >
          <Building className="h-3.5 w-3.5" /> Landlords & Housing ({data.stats.pendingHouses} pending)
        </Chip>
      </div>

      {activeSegment === "stores" ? (
        <Card className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <PanelHead
              title="Store Verification & Merchant Onboarding"
              sub="New store signups land here as pending. Approved stores go live with badges on the homepage."
            />
            <FilterPills value={storeFilter} options={["pending", "approved", "rejected", "all"] as const} onChange={setStoreFilter} />
          </div>

          <div className="mt-4 space-y-3">
            {filteredStores.map((s) => (
              <div key={s.id} className="rounded-(--radius-md) border border-edge bg-surface p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-display text-sm font-extrabold">{s.name}</p>
                      <span className="rounded-full bg-mist px-2 py-0.5 text-[10px] font-bold text-quiet uppercase">
                        {s.flowType} flow
                      </span>
                      <StatusBadge status={s.status} />
                    </div>
                    <p className="mt-1 text-xs text-quiet">
                      {s.typeName} · {s.zoneName} · Phone: {s.phone} · Applied {timeAgo(s.createdAt)}
                    </p>
                    {s.tagline && <p className="mt-0.5 text-xs text-body italic">“{s.tagline}”</p>}
                    {s.ownerName && (
                      <p className="mt-1 text-[11px] text-quiet">
                        Account Owner: <span className="font-semibold text-body">{s.ownerName}</span> ({s.ownerPhone})
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {s.status !== "approved" && (
                      <>
                        <Button
                          size="sm"
                          onClick={() => act("verifyStore", { id: s.id, badge: "verified" })}
                        >
                          Approve · Verified
                        </Button>
                        <Button
                          size="sm"
                          variant="ink"
                          onClick={() => act("verifyStore", { id: s.id, badge: "licensed" })}
                        >
                          Approve · Licensed
                        </Button>
                      </>
                    )}
                    {s.status !== "rejected" && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="!text-rose-600 hover:!border-rose-300"
                        onClick={() => act("rejectStore", { id: s.id })}
                      >
                        Reject
                      </Button>
                    )}
                    {s.status !== "pending" && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => act("resetStore", { id: s.id })}
                      >
                        Reset to Pending
                      </Button>
                    )}
                  
                    {s.ownerId && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="!text-rose-600 hover:!border-rose-300"
                        onClick={() => {
                          const reason = prompt("Ban this store owner account? Optional reason:", "Banned from store moderation");
                          if (reason === null) return;
                          void act("storeBanOwner", { id: s.id, reason: reason || "Banned from store moderation" });
                        }}
                      >
                        Ban owner
                      </Button>
                    )}</div>
                </div>
              </div>
            ))}
            {filteredStores.length === 0 && <EmptyState className="my-6" title="No stores in this queue" sub="All clear!" />}
          </div>
        </Card>
      ) : (
        <Card className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <PanelHead
              title="Landlord & Property Verification"
              sub="Protect tenants from fake viewings and rental scams. Approved properties go live with verified badges."
            />
            <div className="flex gap-1.5">
              {(["pending", "verified", "rejected", "all"] as const).map((hf) => (
                <button
                  key={hf}
                  onClick={() => setHouseFilter(hf)}
                  className={cn(
                    "rounded-full px-3 py-1 text-xs font-bold transition",
                    houseFilter === hf ? "bg-ink text-white" : "bg-surface2 text-quiet hover:text-body"
                  )}
                >
                  {hf.toUpperCase()}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4 space-y-3">
            {filteredHouses.map((h) => (
              <div key={h.id} className="rounded-(--radius-md) border border-edge bg-surface p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="font-display text-sm font-extrabold">{h.title}</p>
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-[10px] font-extrabold",
                          h.status === "verified"
                            ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                            : h.status === "rejected"
                            ? "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300"
                            : "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300"
                        )}
                      >
                        {h.status.toUpperCase()}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-quiet">
                      {h.address} · {h.zoneName} · {h.bedrooms} bed, {h.bathrooms} bath · Rent:{" "}
                      <span className="font-bold price text-body">{ksh(h.rent)}/mo</span> · Deposit: {ksh(h.deposit)}
                    </p>
                    <p className="mt-0.5 text-xs text-quiet">
                      Landlord: <span className="font-semibold text-body">{h.landlordName}</span> ({h.landlordPhone}) · Listed {timeAgo(h.createdAt)}
                    </p>
                    {h.amenities && h.amenities.length > 0 && (
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {h.amenities.map((am, i) => (
                          <span key={i} className="rounded-full bg-mist px-2 py-0.5 text-[10px] font-medium text-quiet">
                            {am}
                          </span>
                        ))}
                      </div>
                    )}
                    <div className="mt-2.5 flex flex-wrap items-center gap-2">
                      {h.photos.length > 0 ? (
                        h.photos.slice(0, 6).map((p) => (
                          <a
                            key={p.id}
                            href={`/housing/${h.id}`}
                            target="_blank"
                            rel="noreferrer"
                            title={p.caption || "Open photo tour"}
                            className="tap relative h-14 w-20 overflow-hidden rounded-(--radius-sm) ring-1 ring-edge transition hover:ring-2"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={p.image}
                              alt={p.caption || h.title}
                              className="h-full w-full object-cover"
                            />
                          </a>
                        ))
                      ) : (
                        <span className="text-[11px] font-semibold text-quiet">No photos on this listing.</span>
                      )}
                      <a
                        href={`/housing/${h.id}`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[11px] font-extrabold underline decoration-2 underline-offset-2"
                        style={{ color: "var(--km-primary)" }}
                      >
                        Open full tour ({h.photos.length})
                      </a>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button size="sm" variant="outline" href={`/housing/${h.id}/manage`}>
                      Manage photos
                    </Button>
                    {h.status !== "verified" && (
                      <Button size="sm" onClick={() => act("verifyHouse", { id: h.id })}>
                        Approve & Badge
                      </Button>
                    )}
                    {h.status !== "rejected" && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="!text-rose-600"
                        onClick={() => act("rejectHouse", { id: h.id })}
                      >
                        Reject
                      </Button>
                    )}
                                      {h.status !== "pending" && (
                      <Button size="sm" variant="outline" onClick={() => act("resetHouse", { id: h.id })}>
                        Reset to Pending
                      </Button>
                    )}
                    <Button size="sm" variant="outline" onClick={() => void act("houseSetActive", { id: h.id, isActive: !(h.isActive ?? true) })}>
                      {(h.isActive ?? true) ? "Hide" : "Show"}
                    </Button>
                    <Button size="sm" variant="outline" className="!text-rose-600 hover:!border-rose-300" onClick={() => { if (confirm("Delete this housing listing permanently?")) void act("houseDelete", { id: h.id }); }}>
                      Delete
                    </Button>
                    {h.landlordUserId && (
                      <Button size="sm" variant="outline" className="!text-rose-600 hover:!border-rose-300" onClick={() => {
                        const reason = prompt("Ban this landlord account? Optional reason:", "Banned from housing moderation");
                        if (reason === null) return;
                        void act("houseBanLandlord", { id: h.id, reason: reason || "Banned from housing moderation" });
                      }}>
                        Ban landlord
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            ))}
            {filteredHouses.length === 0 && <EmptyState className="my-6" title="No property submissions in this view" sub="All clear!" />}
          </div>
        </Card>
      )}
    </div>
  );
}

/* ================= TAB 7: PHARMACY & PRESCRIPTIONS DESK ================= */



