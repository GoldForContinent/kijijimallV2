"use client";

import {
  Banknote,
  CheckCircle2,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  Store,
} from "lucide-react";
import { cn, ksh, timeAgo } from "@/lib/utils";
import { Button, Card } from "@/components/ui";
import { LiveMap, type MapPoint } from "@/components/maps/LiveMap";
import type { RJob } from "./riderTypes";

/** Turn a Kenyan phone number into the digits wa.me expects. */
function waNumber(phone: string) {
  const digits = phone.replace(/\D/g, "");
  if (digits.startsWith("254")) return digits;
  if (digits.startsWith("0")) return `254${digits.slice(1)}`;
  if (digits.length === 9) return `254${digits}`;
  return digits;
}

function distanceKm(a: MapPoint, b: MapPoint) {
  const toRad = (n: number) => (n * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

function quickActionClass(extra?: string) {
  return cn(
    "tap flex flex-1 items-center justify-center gap-1.5 rounded-(--radius-sm) border border-edge bg-surface px-2 py-2 text-[11px] font-extrabold text-body transition hover:border-(--km-primary)/40 hover:bg-mist/40",
    extra
  );
}

export function JobCard({
  job,
  store,
  isHistory,
  busy,
  otp,
  setOtp,
  riderPos,
  onClaim,
  onDeliver,
  onReportIssue,
}: {
  job: RJob;
  store: { name: string; slug: string; phone: string } | undefined;
  isHistory?: boolean;
  busy: number | null;
  otp: Record<number, string>;
  setOtp: (v: (prev: Record<number, string>) => Record<number, string>) => void;
  riderPos?: MapPoint | null;
  onClaim?: () => void;
  onDeliver?: (otpValue: string) => void;
  onReportIssue?: () => void;
}) {
  const isDelivering = job.status === "on_the_way";
  const isReady = job.status === "ready";

  const destLatNum = Number(job.dropOffLat);
  const destLngNum = Number(job.dropOffLng);
  const dest: MapPoint | null =
    job.dropOffLat &&
    job.dropOffLng &&
    Number.isFinite(destLatNum) &&
    Number.isFinite(destLngNum)
      ? { lat: destLatNum, lng: destLngNum }
      : null;
  const dist = dest && riderPos ? distanceKm(riderPos, dest) : null;
  const eta = dist == null ? null : Math.max(1, Math.round(((dist * 1.3) / 25) * 60));

  const navHref = dest
    ? `https://www.google.com/maps/dir/?api=1&destination=${dest.lat},${dest.lng}`
    : job.address
      ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(job.address)}`
      : null;

  const collectCash = job.paymentMethod === "cod" && job.paymentStatus !== "paid" ? job.total : 0;

  return (
    <Card key={job.id} className={cn("p-4", isDelivering && "ring-1 ring-blue-300/60 dark:ring-blue-400/30")}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="price font-extrabold">{job.orderNo}</span>
            <span className="rounded-full bg-mist px-2 py-0.5 text-[10px] font-bold uppercase text-quiet">
              {job.flowType}
            </span>
            <span
              className={cn(
                "rounded-full px-2 py-0.5 text-[10px] font-extrabold",
                isDelivering
                  ? "bg-blue-100 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300"
                  : isReady
                    ? "bg-violet-100 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300"
                    : "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
              )}
            >
              {isDelivering ? "ON THE WAY" : isReady ? "READY FOR PICKUP" : job.status.toUpperCase()}
            </span>
          </div>
          <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-quiet">
            <Store className="h-3.5 w-3.5" /> {store?.name ?? "Store"} • {timeAgo(job.createdAt)}
            {store?.phone && (
              <a
                href={`tel:${store.phone}`}
                className="ml-1 inline-flex items-center gap-1 font-bold text-body underline decoration-1 underline-offset-2"
              >
                <Phone className="h-3 w-3" /> Store
              </a>
            )}
          </p>
        </div>
        <span className="price font-display text-lg font-extrabold">{ksh(job.total)}</span>
      </div>

      {isDelivering && (
        <div className="mt-3">
          <LiveMap
            rider={riderPos ?? null}
            dest={dest}
            label={job.address || "Drop-off"}
            emptyLabel="Start the trip with live location on, and the map fills in."
            className="h-40"
          />
          <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px]">
            <span className="rounded-full bg-mist px-2.5 py-1 font-bold text-quiet">
              {dist == null ? "Distance unavailable" : `${dist.toFixed(1)} km to customer`}
            </span>
            <span className="rounded-full bg-mist px-2.5 py-1 font-bold text-quiet">
              {eta == null ? "ETA unavailable" : `~${eta} min ride`}
            </span>
            {riderPos ? (
              <span className="rounded-full bg-emerald-100 px-2.5 py-1 font-bold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                Live location on
              </span>
            ) : (
              <span className="rounded-full bg-amber-100 px-2.5 py-1 font-bold text-amber-800 dark:bg-amber-500/15 dark:text-amber-200">
                Turn on location sharing
              </span>
            )}
          </div>
        </div>
      )}

      <div className="mt-3 rounded-(--radius-md) bg-surface2 p-3">
        <p className="text-[10px] font-extrabold uppercase tracking-wider text-quiet">Customer</p>
        <p className="mt-1 text-sm font-bold">{job.customerName}</p>
        <p className="mt-1.5 flex items-start gap-1.5 text-xs text-quiet">
          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{job.address || "No address provided"}</span>
        </p>
        {job.notes && (
          <p className="mt-2 rounded-(--radius-sm) bg-amber-50 px-2.5 py-2 text-xs font-semibold text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">
            Note: “{job.notes}”
          </p>
        )}

        {!isHistory && (
          <div className="mt-2.5 flex gap-2">
            <a href={`tel:${job.customerPhone}`} className={quickActionClass()}>
              <Phone className="h-3.5 w-3.5" /> Call
            </a>
            <a
              href={`https://wa.me/${waNumber(job.customerPhone)}`}
              target="_blank"
              rel="noreferrer"
              className={quickActionClass()}
            >
              <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
            </a>
            {navHref && (
              <a href={navHref} target="_blank" rel="noreferrer" className={quickActionClass()}>
                <Navigation className="h-3.5 w-3.5" /> Navigate
              </a>
            )}
          </div>
        )}
      </div>

      {collectCash > 0 && !isHistory && (
        <div className="mt-3 flex items-center justify-between gap-2 rounded-(--radius-md) border border-amber-300 bg-amber-50 px-3 py-2.5 dark:border-amber-500/30 dark:bg-amber-500/10">
          <span className="flex items-center gap-1.5 text-xs font-bold text-amber-900 dark:text-amber-200">
            <Banknote className="h-4 w-4" /> Collect cash on delivery
          </span>
          <span className="price font-extrabold text-amber-900 dark:text-amber-200">{ksh(collectCash)}</span>
        </div>
      )}

      <details className="mt-3">
        <summary className="cursor-pointer text-[10px] font-extrabold uppercase tracking-wider text-quiet">
          Items ({job.itemCount}) · delivery {ksh(job.deliveryFee)}
        </summary>
        <div className="mt-2 space-y-1.5">
          {job.items.map((it, idx) => (
            <div key={idx} className="flex justify-between text-xs">
              <span>
                <span className="font-bold">{it.qty}x</span> {it.name}
                {it.options && <span className="text-quiet"> ({it.options})</span>}
              </span>
              <span className="price font-bold">{ksh(it.price * it.qty)}</span>
            </div>
          ))}
          <div className="flex justify-between border-t border-edge pt-1.5 text-xs">
            <span className="text-quiet">Subtotal + delivery</span>
            <span className="price font-bold">
              {ksh(job.subtotal)} + {ksh(job.deliveryFee)}
            </span>
          </div>
        </div>
      </details>

      {!isHistory && isReady && (
        <Button full className="mt-3" onClick={onClaim} disabled={busy === job.id}>
          {busy === job.id ? "Starting…" : "Start delivery"}
        </Button>
      )}

      {!isHistory && isDelivering && (
        <div className="mt-3 space-y-2">
          <label className="block text-[10px] font-extrabold uppercase tracking-wider text-quiet">
            Customer&apos;s 6-digit delivery code
          </label>
          <input
            value={otp[job.id] ?? ""}
            onChange={(e) =>
              setOtp((s) => ({ ...s, [job.id]: e.target.value.replace(/\D/g, "").slice(0, 6) }))
            }
            placeholder="••••••"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            className="price w-full rounded-(--radius-md) border border-edge bg-surface2 px-4 py-3 text-center text-2xl font-extrabold tracking-[0.45em] outline-none transition placeholder:text-faint focus:border-(--km-primary) focus:bg-surface"
          />
          <Button
            full
            onClick={() => onDeliver && onDeliver((otp[job.id] ?? "").trim())}
            disabled={busy === job.id || (otp[job.id] ?? "").length !== 6}
          >
            {busy === job.id ? "Verifying…" : "Confirm delivery"}
          </Button>
          <p className="text-center text-[11px] text-quiet">
            Only hand over when the customer shares the code shown on their order.
          </p>
        </div>
      )}

      {!isHistory && isDelivering && onReportIssue && (
        <Button
          full
          className="mt-3 border border-amber-200 text-amber-700 hover:bg-amber-50 dark:border-amber-500/20 dark:text-amber-400"
          onClick={onReportIssue}
          disabled={busy === job.id}
        >
          {busy === job.id ? "Reporting…" : "Report issue with this delivery"}
        </Button>
      )}

      {job.status === "delivered" && (
        <div className="mt-3 flex items-center justify-center gap-1.5 rounded-(--radius-sm) bg-emerald-50 p-2 text-xs font-bold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4" /> Delivered. Job complete
        </div>
      )}
    </Card>
  );
}
