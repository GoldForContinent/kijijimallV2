"use client";

import { useState, useEffect, useMemo } from "react";
import { LayoutDashboard, ClipboardList, Bike, Receipt, BadgeCheck, Stethoscope, Layers, Flame, Boxes, Palette, Home, Search, Check, X, AlertTriangle, Clock, Phone, MessageCircle, Eye, RefreshCw, ShieldCheck, TrendingUp, MapPin, Plus, Trash2, Star, ChevronRight, ChevronDown, DollarSign, Inbox, Store as StoreIcon, CheckCircle2, XCircle, AlertCircle, CreditCard, Building, ChefHat, RotateCcw, CalendarCheck, Timer, Download, FileText, Users, HandCoins } from "lucide-react";
import { cn, ksh, timeAgo } from "@/lib/utils";
import { Button, Card, Chip, EmptyState, Field, Notice, Skeleton, SkeletonCircle, SkeletonText, inputCls } from "@/components/ui";
import type { AData, AStore, AHousing, AViewingRequest, AKitchenOrder, AOrder, AConsultation, AListing, ARider } from "./adminTypes";
import { Tile, PanelHead, Input, ColorInput, IconBtn } from "./adminShared";


export function PharmacyTab({
  data,
  act,
}: {
  data: AData;
  act: (a: string, p?: Record<string, unknown>) => Promise<boolean>;
}) {
  const [filter, setFilter] = useState("all");
  const [previewScript, setPreviewScript] = useState<string | null>(null);

  const list = filter === "all" ? data.consultations : data.consultations.filter((c) => c.status === filter);

  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PanelHead
          title="Pharmacy Consultation & Prescription Compliance"
          sub="Kenya Pharmacy and Poisons Board (PPB) compliance desk. Audit medical symptom intakes and doctor script uploads."
        />
        <div className="flex gap-1.5">
          {["all", "pending", "approved", "dispensed", "rejected"].map((st) => (
            <button
              key={st}
              onClick={() => setFilter(st)}
              className={cn(
                "rounded-full px-3 py-1 text-xs font-bold transition",
                filter === st ? "bg-ink text-white" : "bg-surface2 text-quiet hover:text-body"
              )}
            >
              {st.toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4 space-y-3">
        {list.map((c) => (
          <div key={c.id} className="rounded-(--radius-md) border border-edge bg-surface p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-extrabold text-(--km-primary)">{c.ref}</span>
                  <span className="rounded-full bg-mist px-2 py-0.5 text-[10px] font-bold text-quiet uppercase">
                    {c.kind === "prescription" ? "Script Upload" : "Pharmacist Consult"}
                  </span>
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[10px] font-extrabold",
                      c.status === "dispensed"
                        ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                        : c.status === "approved"
                        ? "bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300"
                        : c.status === "rejected"
                        ? "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300"
                        : "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300"
                    )}
                  >
                    {c.status.toUpperCase()}
                  </span>
                </div>

                <p className="mt-1 text-xs text-body">
                  Patient: <strong className="font-bold">{c.customerName}</strong> ({c.customerPhone}) Â· Chemist: {c.storeName}
                </p>

                {c.symptoms && (
                  <p className="mt-1 text-xs text-quiet italic bg-surface2 p-2 rounded-(--radius-sm)">
                    Reported symptoms: â€œ{c.symptoms}â€
                  </p>
                )}

                {c.pharmacistNote && (
                  <p className="mt-1 text-xs text-body font-medium">
                    Pharmacist note: â€œ{c.pharmacistNote}â€
                  </p>
                )}

                {c.orderId && (
                  <p className="mt-1 text-xs text-quiet">
                    Converted to delivery order #{c.orderId}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {c.prescriptionImage && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setPreviewScript(c.prescriptionImage)}
                  >
                    <Eye className="h-3.5 w-3.5" /> View Script
                  </Button>
                )}
                {c.status === "pending" && (
                  <>
                    <Button
                      size="sm"
                      onClick={() => act("consultStatus", { id: c.id, status: "approved" })}
                    >
                      Approve Consult
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="!text-rose-600"
                      onClick={() => act("consultStatus", { id: c.id, status: "rejected", note: "Flagged by Admin" })}
                    >
                      Flag / Reject
                    </Button>
                  </>
                )}
              </div>
            </div>
          </div>
        ))}
        {list.length === 0 && <EmptyState className="my-6" title="No consultations found" sub="All clear!" />}
      </div>

      {/* Prescription Script Image Preview Modal */}
      {previewScript && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-(--radius-lg) border border-edge bg-surface p-5 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-edge">
              <h3 className="font-display text-sm font-extrabold">Prescription Doctor Script Preview</h3>
              <button onClick={() => setPreviewScript(null)} className="text-quiet hover:text-body">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-3 flex justify-center overflow-hidden rounded-(--radius-md) bg-black">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={previewScript} alt="Uploaded prescription" className="max-h-[60vh] object-contain" />
            </div>
            <div className="mt-4 flex justify-end">
              <Button size="sm" onClick={() => setPreviewScript(null)}>
                Close Preview
              </Button>
            </div>
          </div>
        </div>
      )}
    </Card>
  );
}

/* ================= TAB 8: COMMUNITY & SERVICES MODERATION ================= */



