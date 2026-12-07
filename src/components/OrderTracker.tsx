"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Bike, CheckCircle2, Clock3, MapPin, Phone, RefreshCw, AlertTriangle } from "lucide-react";
import { cn, timeAgo } from "@/lib/utils";
import { PaymentClaim } from "@/components/PaymentClaim";
import { LiveMap, type MapPoint } from "@/components/maps/LiveMap";

type RiderTrack = {
  id: number;
  name: string;
  phone: string;
  latitude: string | null;
  longitude: string | null;
  locationUpdatedAt: string | null;
};

type OrderTrack = {
  id: number;
  orderNo: string;
  status: string;
  address: string;
  dropOffLat: string | null;
  dropOffLng: string | null;
  deliveryOtp: string;
  customerPhone: string;
  paymentStatus: string;
  paymentMethod: string;
  paymentReference: string | null;
};

type PaymentTrack = {
  amountDue: number;
  storeName: string;
  payTo: string;
  accountName: string;
  instructions: string;
  method: string;
  status: string;
  verification: string;
  code: string | null;
  claimedAt: string | null;
  confirmedAt: string | null;
};

type TrackData = {
  order: OrderTrack;
  payment: PaymentTrack | null;
  rider: RiderTrack | null;
};

function toPoint(lat: string | null, lng: string | null): MapPoint | null {
  if (!lat || !lng) return null;
  const a = Number(lat);
  const b = Number(lng);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return { lat: a, lng: b };
}

function distanceKm(a: MapPoint, b: MapPoint): number {
  const toRad = (n: number) => (n * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function OrderTracker({ orderId, token }: { orderId: number; token?: string }) {
  const [data, setData] = useState<TrackData | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [locationStale, setLocationStale] = useState(false);
  const terminalRef = useRef(false);

  const load = useCallback(async () => {
    const qs = new URLSearchParams({ ts: String(Date.now()) });
    if (token) qs.set("t", token);
    const res = await fetch(`/api/order/${orderId}/track?${qs.toString()}`, { cache: "no-store" });
    return res.json();
  }, [orderId, token]);

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setInterval> | null = null;

    const tick = async () => {
      /* Don't drain a customer's data while the tab is in the background. */
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
      if (terminalRef.current) return;
      try {
        const json = await load();
        if (cancelled) return;
        if (!json.ok) {
          setErr(json.error ?? "Could not load tracking");
          return;
        }
        terminalRef.current = ["delivered", "cancelled", "rejected"].includes(json.order.status);
        setData({ order: json.order, payment: json.payment ?? null, rider: json.rider ?? null });
        setLocationStale(
          json.rider?.locationUpdatedAt
            ? Date.now() - new Date(json.rider.locationUpdatedAt).getTime() > 120_000
            : false
        );
        setErr(null);
      } catch {
        if (!cancelled) setErr("Network problem. Retrying…");
      }
    };

    tick();
    timer = setInterval(tick, 5000);
    return () => {
      cancelled = true;
      if (timer) clearInterval(timer);
    };
  }, [load]);

  const refresh = async () => {
    setRefreshing(true);
    try {
      const json = await load();
      if (json.ok) {
        terminalRef.current = ["delivered", "cancelled", "rejected"].includes(json.order.status);
        setData({ order: json.order, payment: json.payment ?? null, rider: json.rider ?? null });
        setLocationStale(
          json.rider?.locationUpdatedAt
            ? Date.now() - new Date(json.rider.locationUpdatedAt).getTime() > 120_000
            : false
        );
        setErr(null);
      } else {
        setErr(json.error ?? "Could not refresh tracking");
      }
    } catch {
      setErr("Network problem. Try again.");
    } finally {
      setRefreshing(false);
    }
  };

  const riderPos = data?.rider ? toPoint(data.rider.latitude, data.rider.longitude) : null;
  const destPos = data?.order ? toPoint(data.order.dropOffLat, data.order.dropOffLng) : null;
  const distKm = riderPos && destPos ? distanceKm(riderPos, destPos) : null;
  const etaMinutes = distKm == null ? null : Math.max(2, Math.round((distKm * 1.3) / 25 * 60));
  const status = data?.order.status ?? "";
  const delivering = status === "on_the_way";
  const delivered = status === "delivered";

  const destLabel = destPos ? data?.order.address || "Drop-off" : null;

  return (
    <div className="mt-5 rounded-(--radius-lg) border border-edge bg-surface p-5 shadow-sm">
      <div className="mb-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-full tint">
            <Bike className="h-4 w-4" style={{ color: "var(--km-primary)" }} />
          </span>
          <div>
            <p className="font-display text-base font-extrabold">Live tracking</p>
            <p className="text-[11px] text-quiet">
              {delivered
                ? "Delivered — asante!"
                : riderPos
                  ? "Following your rider in real time"
                  : "Waiting for your rider to start sharing"}
            </p>
          </div>
        </div>
        <span
          className={cn(
            "rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wide",
            delivered
              ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
              : delivering
                ? "bg-blue-100 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300"
                : "bg-mist text-quiet"
          )}
        >
          {status ? status.replace(/_/g, " ") : "—"}
        </span>
      </div>

      {err && <p className="mb-3 text-xs text-rose-600 dark:text-rose-400">{err}</p>}

      <LiveMap
        rider={riderPos}
        dest={destPos}
        label={destLabel}
        emptyLabel={
          data?.order.address
            ? `Drop-off: ${data.order.address}. Your rider's live pin appears here when they start the trip.`
            : "Your rider's live location will appear here once they start the trip."
        }
        className="h-64"
      />

      {locationStale && !delivered && (
        <p className="mt-2 flex items-start gap-2 rounded-(--radius-sm) bg-amber-50 px-3 py-2 text-[11px] font-semibold text-amber-800 dark:bg-amber-500/10 dark:text-amber-200">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          No fresh location for over 2 minutes. Your rider may be underground or out of signal — call them below.
        </p>
      )}

      <div className="mt-3 grid grid-cols-2 gap-2.5 text-xs">
        <div className="rounded-(--radius-sm) border border-edge bg-surface2 p-2.5">
          <p className="text-quiet">Distance to drop-off</p>
          <p className="font-extrabold">{distKm == null ? "—" : `${distKm.toFixed(1)} km`}</p>
          {distKm != null && distKm < 0.2 && (
            <p className="mt-0.5 text-[10px] font-bold text-emerald-600">Rider is nearly there</p>
          )}
        </div>
        <div className="rounded-(--radius-sm) border border-edge bg-surface2 p-2.5">
          <p className="text-quiet">Estimated arrival</p>
          <p className="font-extrabold">
            {etaMinutes == null ? "—" : etaMinutes <= 10 ? `~${etaMinutes} min, nearly there` : `~${etaMinutes} min`}
          </p>
          <p className="mt-0.5 text-[10px] text-quiet">Estimate, not a guarantee</p>
        </div>
        <div className="rounded-(--radius-sm) border border-edge bg-surface2 p-2.5">
          <p className="text-quiet">Rider last update</p>
          <p className="font-extrabold">
            {data?.rider?.locationUpdatedAt ? timeAgo(data.rider.locationUpdatedAt) : "—"}
          </p>
        </div>
        <div className="rounded-(--radius-sm) border border-edge bg-surface2 p-2.5">
          <p className="text-quiet">Delivery code</p>
          <p className="price font-extrabold tracking-[0.2em]">{data?.order.deliveryOtp ?? "—"}</p>
        </div>
      </div>

      {distKm != null && distKm < 0.2 && !delivered && (
        <p className="mt-2 flex items-center gap-2 rounded-(--radius-sm) bg-emerald-50 px-3 py-2 text-[11px] font-bold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
          <CheckCircle2 className="h-3.5 w-3.5" /> Rider is at your gate. Share the 6-digit code.
        </p>
      )}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        {data?.rider ? (
          <div className="flex items-center gap-2 rounded-(--radius-sm) border border-edge bg-surface2 px-3 py-2 text-sm">
            <Bike className="h-4 w-4" style={{ color: "var(--km-primary)" }} />
            <span className="font-bold">{data.rider.name}</span>
            <a
              href={`tel:${data.rider.phone}`}
              className="ml-1 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-extrabold text-white"
              style={{ background: "var(--km-primary)" }}
            >
              <Phone className="h-3 w-3" /> Call
            </a>
          </div>
        ) : (
          <div className="flex items-center gap-2 rounded-(--radius-sm) border border-edge bg-surface2 px-3 py-2 text-xs text-quiet">
            <Clock3 className="h-4 w-4" /> A rider will be assigned after the store packs your order.
          </div>
        )}

        <button
          type="button"
          onClick={refresh}
          disabled={refreshing}
          className="tap flex items-center gap-1.5 rounded-full border border-edge px-3 py-1.5 text-[11px] font-bold disabled:opacity-50"
        >
          <RefreshCw className={cn("h-3 w-3", refreshing && "anim-spin")} />
          Refresh
        </button>
      </div>

      {data?.order && data.order.paymentStatus !== "paid" && data.payment && (
        <div className="mt-3">
          <PaymentClaim
            orderId={data.order.id}
            token={token}
            amountDue={data.payment.amountDue}
            storeName={data.payment.storeName}
            payTo={data.payment.payTo}
            instructions={data.payment.instructions}
            method={data.payment.method}
            status={data.payment.status}
            verification={data.payment.verification}
            code={data.payment.code}
          />
        </div>
      )}

      {delivered && (
        <p className="mt-3 flex items-center gap-2 rounded-(--radius-md) bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4" /> Delivered. Thank you for shopping on PataKaribu!
        </p>
      )}

      {!delivered && (
        <p className="mt-3 flex items-start gap-2 rounded-(--radius-md) bg-surface2 px-3 py-2 text-[11px] leading-relaxed text-quiet">
          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          Meet your rider at the gate and share the 6-digit code above when they arrive. Only hand over once the code
          matches.
        </p>
      )}
    </div>
  );
}
