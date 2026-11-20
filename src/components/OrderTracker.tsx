"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import type * as Leaflet from "leaflet";
import "leaflet/dist/leaflet.css";
import { MapPin, Bike, RefreshCw, Phone, AlertCircle, CheckCircle2 } from "lucide-react";
import { Button, Notice } from "@/components/ui";
import { cn, ksh, timeAgo } from "@/lib/utils";
import { PaymentClaim } from "@/components/PaymentClaim";

let L: typeof Leaflet | null = null;
async function getL(): Promise<typeof Leaflet> {
  if (!L) {
    L = (await import("leaflet")) as unknown as typeof Leaflet;
  }
  return L;
}

function riderIcon() {
  const L = require("leaflet") as typeof Leaflet;
  return L.icon({
    iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
    iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
    iconAnchor: [12, 41],
    popupAnchor: [0, -41],
    iconSize: [25, 41],
  });
}

function destIcon() {
  const L = require("leaflet") as typeof Leaflet;
  return L.icon({
    iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
    iconAnchor: [12, 41],
    popupAnchor: [0, -41],
    iconSize: [25, 41],
  });
}

type TrackData = {
  order: {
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
  payment: {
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
  } | null;
  rider: {
    id: number;
    name: string;
    phone: string;
    latitude: string | null;
    longitude: string | null;
    locationUpdatedAt: string | null;
  } | null;
} | null;

export function OrderTracker({ orderId, token }: { orderId: number; token?: string }) {
  const [data, setData] = useState<TrackData>(null);
  const [err, setErr] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const mapRef = useRef<HTMLDivElement | null>(null);
  const mapInstance = useRef<L.Map | null>(null);
  const riderMarker = useRef<L.Marker | null>(null);
  const destMarker = useRef<L.Marker | null>(null);
  const routeLine = useRef<L.Polyline | null>(null);

  const load = useCallback(async () => {
    const qs = new URLSearchParams({ ts: String(Date.now()) });
    if (token) qs.set("t", token);
    const res = await fetch(`/api/order/${orderId}/track?${qs.toString()}`, { cache: "no-store" });
    return res.json();
  }, [orderId, token]);

  useEffect(() => {
    let cancelled = false;
    let t: ReturnType<typeof setInterval>;
    const go = async () => {
      try {
        const json = await load();
        if (cancelled) return;
        if (!json.ok) {
          setErr(json.error ?? "Could not load tracking");
          return;
        }
        setData(json);
        setErr(null);
      } catch {
        setErr("Network problem. Retrying…");
      }
    };
    go();
    t = setInterval(go, 5000);
    return () => {
      cancelled = true;
      clearInterval(t);
    };
  }, [load]);

  /* Initialise the Leaflet map once, then only move markers/line on updates */
  useEffect(() => {
    let cancelled = false;
    if (!mapRef.current || mapInstance.current) return;
    (async () => {
      const leaflet = await getL();
      if (cancelled || !mapRef.current || mapInstance.current) return;
      const map = leaflet.map(mapRef.current, { zoomControl: true, attributionControl: false }).setView(
        [-1.2921, 36.8219], // Nairobi default
        13
      );
      leaflet.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
      }).addTo(map);
      mapInstance.current = map;
    })();
    return () => {
      cancelled = true;
      if (mapInstance.current) {
        mapInstance.current.remove();
        mapInstance.current = null;
      }
    };
  }, []);

  /* Render markers + route whenever data or map is ready */
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const leaflet = await getL();
      if (cancelled) return;
      const map = mapInstance.current;
      if (!map || !data) return;
      const riderLat = data.rider?.latitude ? parseFloat(data.rider.latitude) : null;
      const riderLng = data.rider?.longitude ? parseFloat(data.rider.longitude) : null;
      const destLat = data.order.dropOffLat ? parseFloat(data.order.dropOffLat) : null;
      const destLng = data.order.dropOffLng ? parseFloat(data.order.dropOffLng) : null;

      // Fit bounds to show rider + destination when both available
      const bounds: [number, number][] = [];
      if (riderLat != null && riderLng != null) bounds.push([riderLat, riderLng]);
      if (destLat != null && destLng != null) bounds.push([destLat, destLng]);

      if (bounds.length > 0) {
        map.fitBounds(bounds as unknown as Leaflet.LatLngBoundsExpression, {
          padding: [60, 60],
          maxZoom: 15,
        });
      } else {
        map.setView([-1.2921, 36.8219], 13);
      }

      // Rider marker
      if (riderLat != null && riderLng != null) {
        if (!riderMarker.current) {
          riderMarker.current = leaflet.marker([riderLat, riderLng], { icon: riderIcon() }).addTo(map);
          riderMarker.current.bindPopup("<b>Your rider</b>").openPopup();
        } else {
          riderMarker.current.setLatLng([riderLat, riderLng]);
        }
      } else if (riderMarker.current) {
        map.removeLayer(riderMarker.current);
        riderMarker.current = null;
      }

      // Destination marker
      if (destLat != null && destLng != null) {
        if (!destMarker.current) {
          destMarker.current = leaflet.marker([destLat, destLng], { icon: destIcon() }).addTo(map);
          destMarker.current.bindPopup("<b>Drop-off here</b>").openPopup();
        } else {
          destMarker.current.setLatLng([destLat, destLng]);
        }
      } else if (destMarker.current) {
        map.removeLayer(destMarker.current);
        destMarker.current = null;
      }

      // Route line between rider and destination
      if (riderLat != null && riderLng != null && destLat != null && destLng != null) {
        if (!routeLine.current) {
          routeLine.current = leaflet.polyline(
            [[riderLat, riderLng], [destLat, destLng]],
            { color: "var(--km-primary, #0e8f63)", weight: 3, opacity: 0.8, dashArray: "6, 8" }
          ).addTo(map);
        } else {
          routeLine.current.setLatLngs([[riderLat, riderLng], [destLat, destLng]]);
        }
      } else if (routeLine.current) {
        map.removeLayer(routeLine.current);
        routeLine.current = null;
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [data]);

  const haversineKm = (): number | null => {
    if (!data?.rider?.latitude || !data?.rider?.longitude || !data.order.dropOffLat || !data.order.dropOffLng)
      return null;
    const toRad = (n: number) => (n * Math.PI) / 180;
    const rLat1 = toRad(parseFloat(data.rider.latitude));
    const rLat2 = toRad(parseFloat(data.order.dropOffLat));
    const dLat = toRad(parseFloat(data.order.dropOffLat) - parseFloat(data.rider.latitude));
    const dLng = toRad(parseFloat(data.order.dropOffLng) - parseFloat(data.rider.longitude));
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(rLat1) * Math.cos(rLat2) * Math.sin(dLng / 2) ** 2;
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return 6371 * c;
  };

  const distKm = haversineKm();
  // ETA at an average boda speed — straight-line distance, no routing API (keeps it free).
  const etaMinutes =
    distKm == null ? null : Math.max(2, Math.round((distKm / 25) * 60));

  const statusLabel = data?.order.status ?? "—";

  return (
    <div className="mt-8 space-y-5">
      <div className="rounded-(--radius-lg) border border-edge bg-surface p-5 shadow-sm">
        <div className="flex items-center justify-between gap-3 mb-3">
          <div className="flex items-center gap-2">
            <Bike className="h-5 w-5 text-(--km-primary)" />
            <span className="font-display text-base font-extrabold">Live tracking</span>
          </div>
          <span
            className={cn(
              "rounded-full px-2.5 py-0.5 text-[11px] font-extrabold",
              statusLabel === "delivered"
                ? "bg-emerald-100 text-emerald-700"
                : statusLabel === "on_the_way"
                  ? "bg-blue-100 text-blue-700"
                  : "bg-mist text-quiet"
            )}
          >
            {statusLabel.replace("_", " ").toUpperCase()}
          </span>
        </div>

        {err && (
          <p className="mb-3 text-xs text-rose-600 dark:text-rose-400">{err}</p>
        )}

        <div
          ref={mapRef}
          className="w-full h-64 rounded-(--radius-md) border border-edge bg-mist/40 overflow-hidden"
        />

        <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
          <div className="rounded-(--radius-sm) border border-edge bg-surface2 p-2.5">
            <p className="text-quiet">Distance to drop-off</p>
            <p className="font-extrabold">
              {distKm == null ? "—" : distKm.toFixed(1) + " km"}
            </p>
            {distKm != null && distKm < 0.2 && (
              <p className="mt-0.5 text-[10px] font-bold text-emerald-600">Rider is nearly there</p>
            )}
          </div>
          <div className="rounded-(--radius-sm) border border-edge bg-surface2 p-2.5">
            <p className="text-quiet">Last rider update</p>
            <p className="font-extrabold">
              {data?.rider?.locationUpdatedAt ? timeAgo(data.rider.locationUpdatedAt) : "—"}
            </p>
          </div>
          <div className="col-span-2 rounded-(--radius-sm) border border-edge bg-surface2 p-2.5">
            <p className="text-quiet">Estimated arrival</p>
            <p className="font-extrabold">
              {etaMinutes == null
                ? "—"
                : etaMinutes <= 10
                  ? `~${etaMinutes} min, nearly there`
                  : `~${etaMinutes} min`}
            </p>
            {distKm != null && distKm < 0.2 && (
              <p className="mt-0.5 text-[10px] font-bold text-emerald-600">Rider is at your gate. Share the code</p>
            )}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 rounded-(--radius-sm) border border-edge bg-surface2 px-3 py-2 text-sm">
            <Phone className="h-4 w-4" /> <span>{data?.rider?.phone ?? "—"}</span>
          </div>          <div className="flex items-center gap-2 rounded-(--radius-sm) border border-edge bg-emerald-50 px-3 py-2 text-sm">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            <span className="font-extrabold text-emerald-700">Delivery code: {data?.order.deliveryOtp}</span>
          </div>
          <button
            onClick={() => {
              setRefreshing(true);
              load()
                .then((json) => {
                  if (json.ok) setData(json.data);
                  setRefreshing(false);
                })
                .catch(() => setRefreshing(false));
            }}
            disabled={refreshing}
            className="tap flex items-center gap-1.5 rounded-full border border-edge px-3 py-1.5 text-[11px] font-bold disabled:opacity-50"
          >
            <RefreshCw className={cn("h-3 w-3", refreshing && "anim-spin")} />
            Refresh
          </button>
        </div>

        {data?.payment && data.order.paymentStatus !== "paid" && (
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

        {data?.order.status === "delivered" && (
          <p className="mt-3 flex items-center gap-2 rounded-(--radius-md) bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
            <CheckCircle2 className="h-4 w-4" /> Delivered. Thank you!
          </p>
        )}
      </div>

      <Notice icon={<AlertCircle className="h-4 w-4" />} className="mb-6">
        Meet your rider at your gate and share the 6-digit code above when they arrive. Only hand over once the code matches.
      </Notice>
    </div>
  );
}
