"use client";

import { useState, useEffect, useMemo } from "react";
import { LayoutDashboard, ClipboardList, Bike, Receipt, BadgeCheck, Stethoscope, Layers, Flame, Boxes, Palette, Home, Search, Check, X, AlertTriangle, Clock, Phone, MessageCircle, Eye, RefreshCw, ShieldCheck, TrendingUp, MapPin, Plus, Trash2, Star, ChevronRight, ChevronDown, DollarSign, Inbox, Store as StoreIcon, CheckCircle2, XCircle, AlertCircle, CreditCard, Building, ChefHat, RotateCcw, CalendarCheck, Timer, Download, FileText, Users, HandCoins } from "lucide-react";
import { cn, ksh, timeAgo } from "@/lib/utils";
import { Button, Card, Chip, EmptyState, Field, Notice, Skeleton, SkeletonCircle, SkeletonText, inputCls } from "@/components/ui";
import type { AData, AStore, AHousing, AViewingRequest, AKitchenOrder, AOrder, AConsultation, AListing, ARider } from "./adminTypes";
import { Tile, PanelHead, Input, ColorInput, IconBtn } from "./adminShared";


export function HomepageTab({ data, act }: { data: AData; act: (a: string, p?: Record<string, unknown>) => Promise<boolean> }) {
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [image, setImage] = useState("");
  const [ctaText, setCtaText] = useState("");
  const [ctaLink, setCtaLink] = useState("/");

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Card className="p-5">
        <PanelHead title="Homepage Sections" sub="Turn sections on/off or reorder them." />
        <ul className="mt-3.5 space-y-2">
          {data.sections.map((s, idx) => (
            <li key={s.key} className="flex items-center justify-between gap-2 rounded-(--radius-sm) border border-edge p-2.5">
              <span className="text-sm font-bold">{s.label}</span>
              <div className="flex items-center gap-1">
                <IconBtn label="Up" onClick={() => act("sectionMove", { key: s.key, dir: -1 })} disabled={idx === 0}>
                  â†‘
                </IconBtn>
                <IconBtn
                  label="Down"
                  onClick={() => act("sectionMove", { key: s.key, dir: 1 })}
                  disabled={idx === data.sections.length - 1}
                >
                  â†“
                </IconBtn>
                <button
                  onClick={() => act("sectionToggle", { key: s.key })}
                  className={cn(
                    "tap ml-1 rounded-full px-3 py-1.5 text-[11px] font-extrabold transition",
                    s.isEnabled
                      ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                      : "bg-mist text-quiet"
                  )}
                >
                  {s.isEnabled ? "On" : "Off"}
                </button>
              </div>
            </li>
          ))}
        </ul>
      </Card>

      <div className="space-y-4">
        <Card className="p-5">
          <PanelHead title="Carousel Banners" sub="Scheduled promotional slides on the customer homepage." />
          <ul className="mt-3.5 space-y-2">
            {data.banners.map((b) => (
              <li key={b.id} className="flex items-center gap-3 rounded-(--radius-sm) border border-edge p-2.5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={b.image} alt="" className="h-10 w-16 shrink-0 rounded-(--radius-xs) object-cover" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold">{b.title}</p>
                  <p className="truncate text-[11px] text-quiet">
                    {b.ctaText} â†’ {b.ctaLink} · {b.isActive ? "live" : "paused"}
                  </p>
                </div>
                <IconBtn label="Toggle" onClick={() => act("bannerToggle", { id: b.id })}>
                  {b.isActive ? <Check className="h-3.5 w-3.5" /> : <X className="h-3.5 w-3.5" />}
                </IconBtn>
                <IconBtn label="Delete" onClick={() => act("bannerDelete", { id: b.id })}>
                  <Trash2 className="h-3.5 w-3.5" />
                </IconBtn>
              </li>
            ))}
            {data.banners.length === 0 && <li className="text-sm text-quiet">No banners yet.</li>}
          </ul>
        </Card>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!title.trim()) return;
            const ok = await act("bannerAdd", {
              title: title.trim(),
              subtitle: subtitle.trim(),
              image: image.trim() || "/img/p19138180-1600x760.jpeg",
              ctaText: ctaText.trim() || "Explore",
              ctaLink: ctaLink.trim() || "/",
            });
            if (ok) {
              setTitle("");
              setSubtitle("");
              setImage("");
              setCtaText("");
              setCtaLink("/");
            }
          }}
          className="rounded-(--radius-lg) border border-dashed border-line2 bg-surface p-5"
        >
          <p className="flex items-center gap-1.5 text-sm font-extrabold">
            <Plus className="h-4 w-4" /> Add Promotional Banner
          </p>
          <div className="mt-3 space-y-2.5">
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Title, for example Mtaani Fridays"
              className="admin-in"
              required
            />
            <input
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              placeholder="Subtitle"
              className="admin-in"
            />
            <input
              value={image}
              onChange={(e) => setImage(e.target.value)}
              placeholder="Image URL (optional)"
              className="admin-in"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <input
                value={ctaText}
                onChange={(e) => setCtaText(e.target.value)}
                placeholder="CTA label (e.g. Shop Now)"
                className="admin-in"
              />
              <input
                value={ctaLink}
                onChange={(e) => setCtaLink(e.target.value)}
                placeholder="/store/baraka-shop"
                className="admin-in"
              />
            </div>
          </div>
          <Button type="submit" full className="mt-3.5">
            Publish Banner
          </Button>
        </form>
      </div>
    </div>
  );
}

/* ================= UI HELPERS ================= */



