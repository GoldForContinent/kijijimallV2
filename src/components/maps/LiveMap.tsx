"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Map as LeafletMap, Marker, Polyline } from "leaflet";
import "leaflet/dist/leaflet.css";
import { LocateFixed, Navigation } from "lucide-react";
import { cn } from "@/lib/utils";

export type MapPoint = { lat: number; lng: number };

type Props = {
  /** Live rider position (only shown when both coordinates are known). */
  rider?: MapPoint | null;
  /** Customer drop-off pin. */
  dest?: MapPoint | null;
  /** Height / spacing classes. Defaults to h-64. */
  className?: string;
  /** Shown in the bottom-left chip, so the map has context. */
  label?: string | null;
  /** Copy shown when neither point is available yet. */
  emptyLabel?: string;
};

let leafletPromise: Promise<typeof import("leaflet")> | null = null;
function loadLeaflet() {
  if (!leafletPromise) leafletPromise = import("leaflet");
  return leafletPromise;
}

/* Inline SVG markers: no external marker images, so the map still works under
   the strict CSP and when unpkg is unreachable. */
const RIDER_SVG = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18.5" cy="17.5" r="3.5"/><circle cx="5.5" cy="17.5" r="3.5"/><circle cx="15" cy="5" r="1"/><path d="M12 17.5V14l-3-3 4-3 2 3h2"/></svg>`;

const DEST_SVG = `<svg width="30" height="30" viewBox="0 0 24 24" fill="none"><path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7Z" fill="#e85d2a" stroke="#ffffff" stroke-width="1.6"/><circle cx="12" cy="9" r="2.4" fill="#ffffff"/></svg>`;

function riderIcon(L: typeof import("leaflet")) {
  return L.divIcon({
    className: "km-map-marker",
    html: `<div style="width:38px;height:38px;border-radius:9999px;background:#0e8f63;border:3px solid #ffffff;box-shadow:0 2px 10px rgba(0,0,0,.35);display:flex;align-items:center;justify-content:center">${RIDER_SVG}</div>`,
    iconSize: [38, 38],
    iconAnchor: [19, 19],
    popupAnchor: [0, -22],
  });
}

function destIcon(L: typeof import("leaflet")) {
  return L.divIcon({
    className: "km-map-marker",
    html: `<div style="filter:drop-shadow(0 2px 3px rgba(0,0,0,.35))">${DEST_SVG}</div>`,
    iconSize: [30, 30],
    iconAnchor: [15, 29],
    popupAnchor: [0, -28],
  });
}

export function LiveMap({
  rider = null,
  dest = null,
  className,
  label = null,
  emptyLabel = "The live map appears once a location is shared.",
}: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const markerRef = useRef<{ rider: Marker | null; dest: Marker | null; line: Polyline | null }>({
    rider: null,
    dest: null,
    line: null,
  });
  const resizeRef = useRef<ResizeObserver | null>(null);
  const hasFitRef = useRef(false);
  const userMovedRef = useRef(false);

  const riderPoint = rider && Number.isFinite(rider.lat) && Number.isFinite(rider.lng) ? rider : null;
  const destPoint = dest && Number.isFinite(dest.lat) && Number.isFinite(dest.lng) ? dest : null;
  const riderLat = riderPoint?.lat ?? null;
  const riderLng = riderPoint?.lng ?? null;
  const destLat = destPoint?.lat ?? null;
  const destLng = destPoint?.lng ?? null;

  const initialPointRef = useRef<MapPoint | null>(destPoint ?? riderPoint ?? null);
  const [ready, setReady] = useState(false);
  const hasPoint = riderLat != null || destLat != null;

  useEffect(() => {
    let cancelled = false;
    const el = containerRef.current;
    if (!el) return;

    (async () => {
      const L = await loadLeaflet();
      if (cancelled || !containerRef.current || mapRef.current) return;

      const start = initialPointRef.current ?? { lat: -1.2864, lng: 36.8172 };
      const map = L.map(containerRef.current, {
        zoomControl: true,
        attributionControl: true,
        scrollWheelZoom: false,
      }).setView([start.lat, start.lng], 14);

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>',
      }).addTo(map);

      mapRef.current = map;
      map.on("dragstart", () => {
        userMovedRef.current = true;
      });
      requestAnimationFrame(() => map.invalidateSize());
      const ro = new ResizeObserver(() => map.invalidateSize());
      ro.observe(containerRef.current);
      resizeRef.current = ro;
      setReady(true);
    })();

    return () => {
      cancelled = true;
      resizeRef.current?.disconnect();
      resizeRef.current = null;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
      markerRef.current = { rider: null, dest: null, line: null };
      hasFitRef.current = false;
      setReady(false);
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    let cancelled = false;

    (async () => {
      const L = await loadLeaflet();
      if (cancelled || !mapRef.current) return;
      const m = mapRef.current;
      const markers = markerRef.current;

      /* Rider */
      if (riderLat != null && riderLng != null) {
        if (!markers.rider) {
          markers.rider = L.marker([riderLat, riderLng], {
            icon: riderIcon(L),
            zIndexOffset: 500,
          }).addTo(m);
        } else {
          markers.rider.setLatLng([riderLat, riderLng]);
        }
      } else if (markers.rider) {
        m.removeLayer(markers.rider);
        markers.rider = null;
      }

      /* Destination */
      if (destLat != null && destLng != null) {
        if (!markers.dest) {
          markers.dest = L.marker([destLat, destLng], { icon: destIcon(L) }).addTo(m);
        } else {
          markers.dest.setLatLng([destLat, destLng]);
        }
      } else if (markers.dest) {
        m.removeLayer(markers.dest);
        markers.dest = null;
      }

      /* Direct line rider → drop-off */
      if (riderLat != null && riderLng != null && destLat != null && destLng != null) {
        const points: [number, number][] = [
          [riderLat, riderLng],
          [destLat, destLng],
        ];
        if (!markers.line) {
          markers.line = L.polyline(points, {
            color: "#0e8f63",
            weight: 3,
            opacity: 0.75,
            dashArray: "6, 8",
          }).addTo(m);
        } else {
          markers.line.setLatLngs(points);
        }
      } else if (markers.line) {
        m.removeLayer(markers.line);
        markers.line = null;
      }

      const bounds: [number, number][] = [];
      if (riderLat != null && riderLng != null) bounds.push([riderLat, riderLng]);
      if (destLat != null && destLng != null) bounds.push([destLat, destLng]);

      if (!hasFitRef.current && bounds.length > 0) {
        m.fitBounds(bounds, { padding: [44, 44], maxZoom: 16 });
        hasFitRef.current = true;
      } else if (
        !userMovedRef.current &&
        riderLat != null &&
        riderLng != null &&
        !m.getBounds().contains([riderLat, riderLng])
      ) {
        /* Keep the rider in view unless the user has panned away. */
        m.panTo([riderLat, riderLng], { animate: true });
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [ready, riderLat, riderLng, destLat, destLng]);

  const recenter = useCallback(() => {
    const map = mapRef.current;
    if (!map) return;
    userMovedRef.current = false;
    const bounds: [number, number][] = [];
    if (riderLat != null && riderLng != null) bounds.push([riderLat, riderLng]);
    if (destLat != null && destLng != null) bounds.push([destLat, destLng]);
    if (bounds.length > 0) map.fitBounds(bounds, { padding: [44, 44], maxZoom: 16 });
  }, [riderLat, riderLng, destLat, destLng]);

  return (
    <div
      className={cn(
        "relative w-full overflow-hidden rounded-(--radius-md) border border-edge bg-mist/40",
        className ?? "h-64"
      )}
    >
      <div ref={containerRef} className="h-full w-full" aria-label="Delivery map" />

      {!hasPoint && (
        <div className="absolute inset-0 z-[400] flex items-center justify-center bg-mist/70 p-6 text-center backdrop-blur-[1px]">
          <p className="text-xs font-semibold text-quiet">{emptyLabel}</p>
        </div>
      )}

      {hasPoint && (
        <button
          type="button"
          onClick={recenter}
          className="absolute right-2 top-2 z-[500] flex h-9 w-9 items-center justify-center rounded-full border border-edge bg-surface/95 shadow-sm transition hover:border-(--km-primary)/40"
          aria-label="Recenter map"
          title="Recenter map"
        >
          <LocateFixed className="h-4 w-4" />
        </button>
      )}

      {label && (
        <div className="absolute bottom-2 left-2 z-[500] max-w-[75%] rounded-full border border-edge bg-surface/95 px-3 py-1.5 text-[11px] font-bold shadow-sm">
          <span className="flex items-center gap-1.5 truncate">
            <Navigation className="h-3 w-3 shrink-0" style={{ color: "var(--km-primary)" }} />
            <span className="truncate">{label}</span>
          </span>
        </div>
      )}
    </div>
  );
}
