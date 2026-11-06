"use client";

import { useEffect, useState } from "react";
import { Plus, Package, Clock, RotateCcw, X, CheckCircle2, Bell, Phone, Mail } from "lucide-react";
import { cn, ksh, timeAgo } from "@/lib/utils";
import { Button, Card, EmptyState } from "@/components/ui";
import { VendorShell } from "./VendorShell";
import type { VData, Act } from "./shared";
import { useVendorData } from "./shared";

type Vendor = ReturnType<typeof useVendorData>;

interface Listing {
  id: number;
  title: string;
  description: string | null;
  price: number;
  category: string;
  condition: string;
  image: string | null;
  isNegotiable: boolean;
  isActive: boolean;
  isSold: boolean;
  createdAt: string;
}

export function ListingsDashboard({ vendor }: { vendor: Vendor }) {
  const { data, err, act, sound, setSound, placed, showAlert, ack } = vendor;
  const [tab, setTab] = useState("live");
  const [listings, setListings] = useState<Listing[]>([]);
  const [loaded, setLoaded] = useState(false);

  const d = data!;
  const liveListings = listings.filter((l) => l.isActive && !l.isSold);
  const soldListings = listings.filter((l) => l.isSold);
  const hiddenListings = listings.filter((l) => !l.isActive && !l.isSold);

  const tabs = [
    { key: "live", label: "Live", icon: <Package className="h-4 w-4" />, badge: liveListings.length },
    { key: "sold", label: "Sold", icon: <CheckCircle2 className="h-4 w-4" />, badge: soldListings.length },
    { key: "hidden", label: "Hidden", icon: <X className="h-4 w-4" />, badge: hiddenListings.length },
  ];

  useEffect(() => {
    setLoaded(false);
    fetch("/api/my-posts", { cache: "no-store" })
      .then((r) => r.json())
      .then((json) => {
        if (json.ok) {
          setListings(
            (json.posts ?? []).map((p: any) => ({
              id: p.id,
              title: p.title,
              description: p.description,
              price: p.price,
              category: p.category,
              condition: p.condition,
              image: p.image,
              isNegotiable: p.isNegotiable,
              isActive: p.isActive,
              isSold: p.isSold,
              createdAt: p.createdAt,
            })),
          );
        }
        setLoaded(true);
      })
      .catch(() => setLoaded(true));
  }, []);

  const toggleActive = (id: number, current: boolean) => {
    act("listingToggle", { id }).then((ok: boolean) => {
      if (ok) {
        setListings((prev) => prev.map((l) => (l.id === id ? { ...l, isActive: !current } : l)));
      }
    });
  };

  const markSold = (id: number) => {
    act("listingToggle", { id }).then((ok: boolean) => {
      if (ok) {
        setListings((prev) => prev.map((l) => (l.id === id ? { ...l, isSold: true, isActive: false } : l)));
      }
    });
  };

  const del = (id: number) => {
    if (!window.confirm("Delete this listing?")) return;
    act("listingDelete", { id }).then((ok: boolean) => {
      if (ok) setListings((prev) => prev.filter((l) => l.id !== id));
    });
  };

  const currentList = tab === "live" ? liveListings : tab === "sold" ? soldListings : hiddenListings;

  const alert = showAlert ? (
    <div className="anim-pop rounded-(--radius-md) border border-edge bg-mist p-4">
      <div className="flex items-start gap-3">
        <Bell className="h-4 w-4" style={{ color: "var(--km-primary)" }} />
        <div>
          <p className="font-display font-extrabold text-sm">New order: {d.orders.find((o) => o.id === placed?.id)?.orderNo}</p>
          <p className="text-xs text-quiet mt-0.5">{d.orders.find((o) => o.id === placed?.id)?.customerName}</p>
        </div>
        <button onClick={ack} className="mt-2 text-xs font-bold" style={{ color: "var(--km-primary)" }}>
          Dismiss
        </button>
      </div>
    </div>
  ) : null;

  return (
    <VendorShell
      data={d}
      err={err}
      tabs={tabs}
      tab={tab}
      setTab={setTab}
      sound={sound}
      setSound={setSound}
      blurb="List & connect: post items, mark them sold, renew them. Buyers contact you directly — no cart, no delivery."
      stats={[
        { icon: <Package className="h-3 w-3" />, label: "Live listings", value: String(liveListings.length) },
        { icon: <CheckCircle2 className="h-3 w-3" />, label: "Sold", value: String(soldListings.length) },
        { icon: <Clock className="h-3 w-3" />, label: "Hidden", value: String(hiddenListings.length) },
        { icon: <Phone className="h-3 w-3" />, label: "Enquiries", value: String(d.orders.length) },
      ]}
      alert={alert}
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {currentList.map((l) => (
          <Card key={l.id} className="flex flex-col overflow-hidden group">
            <div className="relative h-44 overflow-hidden bg-mist">
              {l.image ? (
                <img src={l.image} alt={l.title} className="h-full w-full object-cover group-hover:scale-105 transition" />
              ) : (
                <div className="h-full w-full flex items-center justify-center text-[11px] text-quiet">No photo</div>
              )}
              {l.isSold && (
                <div className="absolute inset-0 bg-ink/60 flex items-center justify-center">
                  <span className="text-white font-extrabold text-sm">SOLD</span>
                </div>
              )}
              {!l.isActive && !l.isSold && (
                <div className="absolute inset-0 bg-amber-900/90 flex items-center justify-center">
                  <span className="text-amber-100 font-extrabold text-sm">HIDDEN</span>
                </div>
              )}
            </div>
            <div className="flex-1 flex-col p-4">
              <div className="flex items-start justify-between gap-2 mb-2">
                <h3 className="font-extrabold text-sm truncate">{l.title}</h3>
                <span
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-extrabold",
                    l.isSold
                      ? "bg-emerald-100 text-emerald-700"
                      : !l.isActive
                      ? "bg-amber-100 text-amber-800"
                      : "bg-surface text-body",
                  )}
                >
                  {l.isSold ? "Sold" : l.isActive ? "Active" : "Hidden"}
                </span>
              </div>
              <p className="text-[11px] text-quiet truncate mb-2">{l.category}</p>
              <p className="text-xs font-bold" style={{ color: "var(--km-accent)" }}>
                {ksh(l.price)}{l.isNegotiable ? " · negotiable" : ""}
              </p>
              <p className="text-[10px] text-quiet mt-1">{timeAgo(l.createdAt)}</p>
              <div className="mt-auto flex gap-2 pt-3">
                {l.isActive && !l.isSold && (
                  <Button size="sm" variant="outline" onClick={() => markSold(l.id)} className="flex-1">
                    Mark sold
                  </Button>
                )}
                {!l.isActive && !l.isSold && (
                  <Button size="sm" variant="outline" onClick={() => toggleActive(l.id, false)} className="flex-1">
                    Show
                  </Button>
                )}
                {l.isActive && !l.isSold && (
                  <Button size="sm" variant="outline" onClick={() => toggleActive(l.id, true)} className="flex-1">
                    Hide
                  </Button>
                )}
                <button
                  onClick={() => del(l.id)}
                  className="tap flex-1 border border-destructive text-destructive text-xs font-bold py-2 transition hover:bg-rose-50 dark:hover:bg-rose-500/5"
                >
                  Delete
                </button>
              </div>
            </div>
          </Card>
        ))}
        {currentList.length === 0 && loaded && (
          <div className="col-span-full flex flex-col items-center justify-center py-12 text-center">
            <Package className="h-10 w-10 text-body/25" />
            <p className="mt-3 text-sm font-extrabold text-quiet">No listings</p>
            <p className="mt-1 text-xs text-body/50">
              {tab === "live" ? "Post your first item from the Marketplace page." : tab === "sold" ? "Sold items appear here." : "Hidden items appear here."}
            </p>
          </div>
        )}
      </div>
    </VendorShell>
  );
}
