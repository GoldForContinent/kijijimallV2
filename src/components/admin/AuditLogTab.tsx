"use client";

import { useState, useEffect, useMemo } from "react";
import { LayoutDashboard, ClipboardList, Bike, Receipt, BadgeCheck, Stethoscope, Layers, Flame, Boxes, Palette, Home, Search, Check, X, AlertTriangle, Clock, Phone, MessageCircle, Eye, RefreshCw, ShieldCheck, TrendingUp, MapPin, Plus, Trash2, Star, ChevronRight, ChevronDown, DollarSign, Inbox, Store as StoreIcon, CheckCircle2, XCircle, AlertCircle, CreditCard, Building, ChefHat, RotateCcw, CalendarCheck, Timer, Download, FileText, Users, HandCoins } from "lucide-react";
import { cn, ksh, timeAgo } from "@/lib/utils";
import { Button, Card, Chip, EmptyState, Field, Notice, Skeleton, SkeletonCircle, SkeletonText, inputCls } from "@/components/ui";
import type { AData, AStore, AHousing, AViewingRequest, AKitchenOrder, AOrder, AConsultation, AListing, ARider } from "./adminTypes";
import { Tile, PanelHead, Input, ColorInput, IconBtn } from "./adminShared";


export function AuditLogTab({ data }: { data: AData }) {
  const logs = [...data.auditLogs].sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));

  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <PanelHead title="Admin Audit Log" sub="Tamper-evident record of admin actions across orders, stores, houses, and overrides." />
        </div>
      </div>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-xs border-collapse">
          <thead>
            <tr className="border-b border-edge">
              <th className="pb-2 text-left text-[10px] font-extrabold uppercase tracking-wider text-quiet">When</th>
              <th className="pb-2 text-left text-[10px] font-extrabold uppercase tracking-wider text-quiet">Admin</th>
              <th className="pb-2 text-left text-[10px] font-extrabold uppercase tracking-wider text-quiet">Action</th>
              <th className="pb-2 text-left text-[10px] font-extrabold uppercase tracking-wider text-quiet">Target</th>
              <th className="pb-2 text-left text-[10px] font-extrabold uppercase tracking-wider text-quiet">Target ID</th>
              <th className="pb-2 text-left text-[10px] font-extrabold uppercase tracking-wider text-quiet">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-edge">
            {logs.length === 0 ? (
              <tr>
                <td colSpan={6} className="h-24 flex items-center justify-center">
                  <EmptyState className="my-0" icon={<FileText className="h-6 w-6" />} title="No admin actions yet" sub="Actions you take will appear here." />
                </td>
              </tr>
            ) : (
              logs.map((entry) => (
                <tr key={`${entry.at}-${entry.action}-${entry.targetId}`} className="hover:bg-mist/30">
                  <td className="py-2.5 text-body font-medium">{new Date(entry.at).toLocaleString([], { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</td>
                  <td className="py-2.5 text-body font-medium">{entry.actor}</td>
                  <td className="py-2.5 text-quiet uppercase text-[10px] font-bold">{entry.action}</td>
                  <td className="py-2.5 text-body">{entry.target}</td>
                  <td className="py-2.5 text-quiet">{entry.targetId ?? "â€”"}</td>
                  <td className="py-2.5 text-quiet max-w-xs truncate">
                    {entry.meta && Object.entries(entry.meta).length > 0
                      ? Object.entries(entry.meta)
                          .map(([k, v]) => `${k}: ${String(v)}`)
                          .join(" Â· ")
                      : "â€”"}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {logs.length > 0 && (
        <p className="mt-4 text-[10px] text-faint">
          {logs.length} action{logs.length > 1 ? "s" : ""} logged. Entries are appended only and kept for the last 500 actions.
        </p>
      )}
    </Card>
  );
}

/* ================= TAB 3: PHASE 3 - VERTICAL HUBS & SLAS ================= */



