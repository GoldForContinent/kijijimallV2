"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Bike,
  MapPin,
  Phone,
  Clock,
  Package,
  CheckCircle2,
  Navigation,
  KeyRound,
  RefreshCw,
  AlertCircle,
  Banknote,
  ChevronRight,
  Truck,
  Store,
} from "lucide-react";
import { cn, ksh, timeAgo } from "@/lib/utils";
import { useKeyboardShortcuts } from "@/lib/keyboard";
import { Button, Card, Chip, EmptyState, Notice, Skeleton, SkeletonCircle, SkeletonText } from "@/components/ui";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import type { RData, RJob, RPool } from "./riderTypes";
import { JobCard } from "./JobCard";
import { RiderTile as Tile } from "./RiderTile";

export function RiderClient() {
  const [data, setData] = useState<RData | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [tab, setTab] = useState<"mine" | "available" | "history">("mine");
  const [refreshing, setRefreshing] = useState(false);
  const [otp, setOtp] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState<number | null>(null);
  const [lastSynced, setLastSynced] = useState<string | null>(null);
  const prevPoolCount = useRef<number>(0);
  const hasLoaded = useRef(false);
  const cancelled = useRef(false);
  const [reportJobId, setReportJobId] = useState<number | null>(null);
  const [reportIssueType, setReportIssueType] = useState("");
  const [reportNote, setReportNote] = useState("");
  const [sharingLocation, setSharingLocation] = useState(false);
  const [shareError, setShareError] = useState<string | null>(null);
  const [lastShared, setLastShared] = useState<string | null>(null);
  const locationWatchId = useRef<number | null>(null);
  const prevJobIds = useRef<Set<number>>(new Set());

  const load = useCallback(async () => {
    const res = await fetch("/api/rider?t=" + Date.now(), { cache: "no-store" });
    return res.json();
  }, []);

  const playNewOrderSound = useCallback(() => {
    try {
      const ctx = new AudioContext();
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.connect(g);
      g.connect(ctx.destination);
      o.frequency.value = 880;
      g.gain.value = 0.05;
      o.start();
      o.stop(ctx.currentTime + 0.18);
      setTimeout(() => ctx.close().catch(() => undefined), 300);
    } catch {
      /* audio unavailable */
    }
  }, []);

  const handleLoaded = useCallback(
    (json: { ok: boolean; data?: RData; error?: string }) => {
      if (cancelled.current) return;
      if (!json.ok) {
        setErr(json.error ?? "Could not load rider data");
        return;
      }
      const next = json.data!;
      if (hasLoaded.current && next.pool.length > prevPoolCount.current && next.pool.length > 0) {
        playNewOrderSound();
        navigator.vibrate?.(150);
      }
      const freshAssigned = next.jobs.some((j) => j.status === "ready" && !prevJobIds.current.has(j.id));
      if (hasLoaded.current && freshAssigned) {
        playNewOrderSound();
        navigator.vibrate?.([120, 80, 120]);
      }
      if (!hasLoaded.current) {
        try {
          if (window.localStorage.getItem("km_rider_share") === "1") setSharingLocation(true);
        } catch {
          /* storage unavailable */
        }
      }
      prevJobIds.current = new Set(next.jobs.map((j) => j.id));
      prevPoolCount.current = next.pool.length;
      hasLoaded.current = true;
      setData(next);
      setErr(null);
      setLastSynced(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
    },
    [playNewOrderSound]
  );

  const sendCurrentPosition = useCallback(() => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setShareError("This browser cannot share your location.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        fetch("/api/rider", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "shareLocation",
            latitude: latitude.toFixed(6),
            longitude: longitude.toFixed(6),
          }),
        })
          .then((res) => res.json())
          .then((json) => {
            if (json.ok) {
              setLastShared(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
              setShareError(null);
            } else {
              setShareError(json.error ?? "Could not send your location.");
            }
          })
          .catch(() => setShareError("Could not send your location. Check your connection."));
      },
      (e) => {
        setShareError(
          e.code === e.PERMISSION_DENIED
            ? "Location permission is blocked. Allow location for this site in your browser settings."
            : "Could not read your GPS. Move to an open area and try again."
        );
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 5000 }
    );
  }, []);

  const toggleSharing = () => {
    const next = !sharingLocation;
    setSharingLocation(next);
    try {
      window.localStorage.setItem("km_rider_share", next ? "1" : "0");
    } catch {
      /* storage unavailable */
    }
    if (next) {
      setShareError(null);
      sendCurrentPosition();
    }
  };

  useEffect(() => {
    cancelled.current = false;
    load().then(handleLoaded);
    const t = setInterval(() => {
      load().then(handleLoaded);
    }, 5000);
    return () => {
      cancelled.current = true;
      clearInterval(t);
    };
  }, [load, handleLoaded]);

  /* Live rider location sharing — posts lat/lng while the rider is on duty. */
  useEffect(() => {
    if (!sharingLocation || !data?.rider.isActive || !navigator.geolocation) return;

    let lastPost = 0;
    const id = navigator.geolocation.watchPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        const now = Date.now();
        if (now - lastPost < 8000) return;
        lastPost = now;
        fetch("/api/rider", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "shareLocation",
            latitude: latitude.toFixed(6),
            longitude: longitude.toFixed(6),
          }),
        })
          .then((res) => res.json())
          .then((json) => {
            if (json.ok) {
              setLastShared(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
              setShareError(null);
            }
          })
          .catch(() => setShareError("Location updates are failing. Check your connection."));
      },
      (e) => {
        setShareError(
          e.code === e.PERMISSION_DENIED
            ? "Location permission is blocked. Allow location for this site in your browser settings."
            : "GPS signal lost. Move to an open area."
        );
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 10000 }
    );
    locationWatchId.current = id;
    return () => {
      if (locationWatchId.current !== null) {
        navigator.geolocation.clearWatch(locationWatchId.current);
        locationWatchId.current = null;
      }
    };
  }, [sharingLocation, data?.rider.isActive]);

  const refresh = async () => {
    setRefreshing(true);
    const json = await load();
    handleLoaded(json);
    setRefreshing(false);
  };

  useKeyboardShortcuts({
    onRefresh: refresh,
    onTab: (key) => {
      if (key === "1") setTab("mine");
      if (key === "2") setTab("available");
      if (key === "3") setTab("history");
    },
    onCloseModal: () => setReportJobId(null),
  });

  const act = async (action: string, payload: Record<string, unknown> = {}) => {
    setBusy((payload.orderId as number) ?? 9999);
    const res = await fetch("/api/rider", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, ...payload }),
    });
    const json = await res.json();
    setBusy(null);
    if (!json.ok) {
      setErr(json.error ?? "Action failed");
      setTimeout(() => setErr(null), 3500);
      return false;
    }
    const data = await load();
    handleLoaded(data);
    return true;
  };

  const handleReportIssue = async () => {
    if (!reportJobId) return;
    setBusy(reportJobId);
    const ok = await act("reportIssue", {
      orderId: reportJobId,
      issueType: reportIssueType.trim(),
      note: reportNote.trim(),
    });
    setBusy(null);
    if (ok) {
      setReportJobId(null);
      setReportIssueType("");
      setReportNote("");
    }
  };

  if (err && !data) {
    return (
      <Notice icon={<AlertCircle className="h-4 w-4" />} className="mt-6">
        {err}
      </Notice>
    );
  }

  if (!data) {
    return (
      <div className="mt-10 space-y-6 p-6">
        <SkeletonCircle className="mx-auto" />
        <SkeletonText lines={3} lastWidth="40%" />
        <Skeleton className="mt-4 w-3/4 mx-auto h-10" />
      </div>
    );
  }

  const rank = (status: string) => (status === "on_the_way" ? 0 : status === "ready" ? 1 : 2);
  const mine = [...data.jobs].sort(
    (a, b) =>
      rank(a.status) - rank(b.status) ||
      new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
  const pool = data.pool;
  const history = data.jobs.filter((j) => j.status === "delivered");
  const riderPos =
    data.rider.latitude && data.rider.longitude
      ? { lat: Number(data.rider.latitude), lng: Number(data.rider.longitude) }
      : null;
  const hasDelivering = data.jobs.some((j) => j.status === "on_the_way");
  const totalEarned = history.reduce((s, j) => s + j.deliveryFee, 0);

  return (
    <ErrorBoundary>
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Tile icon={<Truck className="h-4 w-4" />} label="Active" value={String(data.stats.active)} sub="On your board" />
        <Tile icon={<Navigation className="h-4 w-4" />} label="Delivering" value={String(data.stats.delivering)} sub="Out on the road" />
        <Tile icon={<CheckCircle2 className="h-4 w-4" />} label="Done today" value={String(data.stats.completedToday)} sub="Completed deliveries" />
        <Tile
          icon={<Banknote className="h-4 w-4" />}
          label="COD due"
          value={ksh(data.stats.codDue)}
          sub="Need remittance"
          hot={data.stats.codDue > 0}
        />
      </div>

      <Card className="p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full text-white" style={{ background: "var(--km-primary)" }}>
              <Banknote className="h-5 w-5" />
            </span>
            <div>
              <p className="font-display font-extrabold">Earnings</p>
              <p className="flex items-center gap-1.5 text-xs text-quiet">
                {ksh(totalEarned)} earned from delivery fees · {ksh(data.stats.codDue)} COD outstanding
              </p>
            </div>
          </div>
          {lastSynced && (
            <span className="text-[10px] text-quiet hidden sm:inline">Synced {lastSynced}</span>
          )}
        </div>
      </Card>

      <Card className="p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span
              className="flex h-10 w-10 items-center justify-center rounded-full text-white"
              style={{ background: "var(--km-primary)" }}
            >
              <Bike className="h-5 w-5" />
            </span>
            <div>
              <p className="font-display font-extrabold">{data.rider.name}</p>
              <p className="flex items-center gap-1.5 text-xs text-quiet">
                <MapPin className="h-3.5 w-3.5" /> {data.rider.zoneName} · <a href={`tel:${data.rider.phone}`} className="hover:text-body">{data.rider.phone}</a>
              </p>
              <p
                className={cn(
                  "mt-1 flex items-center gap-1.5 text-[10px] font-bold",
                  sharingLocation ? "text-emerald-600 dark:text-emerald-400" : "text-quiet"
                )}
              >
                <span
                  className={cn(
                    "h-1.5 w-1.5 rounded-full",
                    sharingLocation ? "bg-emerald-500" : "bg-faint"
                  )}
                />
                {sharingLocation
                  ? `Live location on${lastShared ? ` · sent ${lastShared}` : " · waiting for GPS"}`
                  : "Live location off — customers cannot see you on the map"}
              </p>
              {shareError && (
                <p className="mt-1 max-w-xs text-[10px] font-semibold text-rose-600 dark:text-rose-400">
                  {shareError}
                </p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => act("toggleDuty")}
              className={cn(
                "tap rounded-full px-3 py-1.5 text-xs font-extrabold transition ring-1",
                data.rider.isActive
                  ? "bg-emerald-100 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/20"
                  : "bg-mist text-quiet ring-edge"
              )}
            >
              {data.rider.isActive ? "On duty" : "Off duty"}
            </button>
            {data.rider.isActive && (
              <button
                onClick={toggleSharing}
                className={cn(
                  "tap flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-extrabold transition border",
                  sharingLocation
                    ? "border-emerald-500/60 bg-emerald-50 text-emerald-700 dark:border-emerald-400/40 dark:bg-emerald-500/10 dark:text-emerald-300"
                    : "border-edge bg-surface text-body hover:border-(--km-primary)/40"
                )}
              >
                <span
                  className={cn(
                    "h-1.5 w-1.5 rounded-full",
                    sharingLocation ? "bg-emerald-500" : "bg-faint"
                  )}
                />
                {sharingLocation ? "Sharing location" : "Share location"}
              </button>
            )}
            <button
              onClick={refresh}
              disabled={refreshing}
              className="tap flex items-center gap-1.5 rounded-full border border-edge bg-surface px-3 py-1.5 text-xs font-bold text-body transition hover:border-(--km-primary)/40 hover:shadow-xs disabled:opacity-60"
            >
              <RefreshCw className={cn("h-3.5 w-3.5", refreshing && "anim-spin")} />
              Sync
            </button>
            {lastSynced && (
              <span className="text-[10px] text-quiet hidden sm:inline">Synced {lastSynced}</span>
            )}
          </div>
        </div>
      </Card>

      {err && (
        <Notice icon={<AlertCircle className="h-4 w-4" />}>
          {err}
        </Notice>
      )}

      {hasDelivering && !sharingLocation && data.rider.isActive && (
        <Notice icon={<MapPin className="h-4 w-4" />}>
          <span className="flex flex-wrap items-center justify-between gap-2">
            <span>You are on a delivery but the customer cannot see you on the map yet.</span>
            <button
              onClick={toggleSharing}
              className="tap rounded-full px-3 py-1.5 text-[11px] font-extrabold text-white"
              style={{ background: "var(--km-primary)" }}
            >
              Turn on live location
            </button>
          </span>
        </Notice>
      )}

      <div className="flex flex-wrap gap-2">
        <Chip active={tab === "mine"} onClick={() => setTab("mine")} className="text-xs">
          My deliveries ({mine.length})
        </Chip>
        <Chip active={tab === "available"} onClick={() => setTab("available")} className="text-xs">
          Available to claim ({pool.length})
        </Chip>
        <Chip active={tab === "history"} onClick={() => setTab("history")} className="text-xs">
          History ({history.length})
        </Chip>
      </div>

      {tab === "mine" && (
        <div className="space-y-3">
          {mine.length === 0 && (
            <EmptyState
              icon={<Package className="h-6 w-6" />}
              title="Nothing assigned yet"
              sub="Claim an order from the Available tab when stores mark them ready."
            />
          )}
          {mine.map((job) => (
            <JobCard
              key={job.id}
              job={job}
              store={data.stores[job.storeId]}
              isHistory={false}
              busy={busy}
              otp={otp}
              setOtp={setOtp}
              riderPos={riderPos}
              onClaim={() => act("acceptJob", { orderId: job.id })}
              onDeliver={(otpValue) => act("deliverWithOtp", { orderId: job.id, otp: otpValue })}
              onReportIssue={() => setReportJobId(job.id)}
            />
          ))}
        </div>
      )}

      {tab === "available" && (
        <div className="space-y-3">
          {pool.length === 0 && (
            <EmptyState
              icon={<Clock className="h-6 w-6" />}
              title="No orders ready yet"
              sub="Check back shortly. Vendors mark orders ready as they pack."
            />
          )}
          {pool.map((job) => {
            const store = data.stores[job.storeId];
            return (
              <Card key={job.id} className="p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="price font-extrabold">{job.orderNo}</span>
                      <span className="rounded-full bg-mist px-2 py-0.5 text-[10px] font-bold uppercase text-quiet">
                        {job.flowType}
                      </span>
                    </div>
                    <p className="mt-1 flex items-center gap-1.5 text-xs text-quiet">
                      <Store className="h-3.5 w-3.5" /> {store?.name ?? "Store"} · {timeAgo(job.createdAt)}
                    </p>
                  </div>
                  <span className="price font-display text-lg font-extrabold">{ksh(job.total)}</span>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-(--radius-sm) bg-surface2 p-2.5">
                    <p className="text-quiet">Drop-off</p>
                    <p className="mt-0.5 font-bold">{job.customerName}</p>
                    <p className="text-quiet truncate">{job.address || "—"}</p>
                  </div>
                  <div className="rounded-(--radius-sm) bg-surface2 p-2.5 text-right">
                    <p className="text-quiet">Items</p>
                    <p className="mt-0.5 font-extrabold">{job.itemCount}</p>
                    <p className="text-quiet">Delivery {ksh(job.deliveryFee)}</p>
                  </div>
                </div>

                <Button full className="mt-3" onClick={() => act("acceptJob", { orderId: job.id })} disabled={busy === job.id || !data.rider.isActive}>
                  {busy === job.id ? "Claiming…" : data.rider.isActive ? "Claim this job" : "Go on duty to claim"}
                </Button>
              </Card>
            );
          })}
        </div>
      )}

      {tab === "history" && (
        <div className="space-y-3">
          {history.length === 0 && (
            <EmptyState
              icon={<CheckCircle2 className="h-6 w-6" />}
              title="No completed deliveries yet"
              sub="Delivered jobs will appear here once you finish them."
            />
          )}
          {history.map((job) => (
            <JobCard
              key={job.id}
              job={job}
              store={data.stores[job.storeId]}
              isHistory={true}
              busy={busy}
              otp={otp}
              setOtp={setOtp}
              riderPos={riderPos}
            />
          ))}
        </div>
      )}

      {reportJobId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-(--radius-lg) border border-edge bg-surface p-5 shadow-2xl">
            <h3 className="font-display text-base font-extrabold">Report Delivery Issue</h3>
            <p className="mt-1 text-xs text-quiet">
              Tell us what went wrong with this delivery.
            </p>
            <div className="mt-3 space-y-2">
              <label className="block text-[10px] font-extrabold uppercase tracking-wider text-quiet">
                Issue type
              </label>
              <select
                value={reportIssueType}
                onChange={(e) => setReportIssueType(e.target.value)}
                className="w-full rounded-(--radius-sm) border border-edge bg-surface2 px-4 py-2.5 text-sm"
              >
                <option value="">Select an issue…</option>
                <option value="customer_not_home">Customer not home</option>
                <option value="wrong_address">Wrong or incomplete address</option>
                <option value="access_denied">Building/gate access denied</option>
                <option value="safety_concern">Safety concern</option>
                <option value="other">Other</option>
              </select>
              <label className="block text-[10px] font-extrabold uppercase tracking-wider text-quiet">
                Details
              </label>
              <textarea
                value={reportNote}
                onChange={(e) => setReportNote(e.target.value)}
                rows={3}
                placeholder="What happened?"
                className="w-full rounded-(--radius-sm) border border-edge bg-surface2 px-4 py-2.5 text-sm"
              />
            </div>
            <div className="mt-4 flex gap-2">
              <Button
                full
                disabled={busy === reportJobId || !reportIssueType.trim()}
                onClick={handleReportIssue}
              >
                {busy === reportJobId ? "Submitting…" : "Submit report"}
              </Button>
              <button
                onClick={() => setReportJobId(null)}
                className="flex-1 tap flex items-center justify-center rounded-(--radius-sm) border border-edge px-3 py-2 text-sm font-bold text-quiet hover:bg-mist/50"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
    </ErrorBoundary>
  );
}


