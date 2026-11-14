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

interface RiderProfile {
  id: number;
  name: string;
  phone: string;
  zoneId: number;
  zoneName: string;
  isActive: boolean;
  jobsCount: number;
}

interface RItem {
  productId: number;
  dealId?: number;
  name: string;
  image?: string;
  price: number;
  qty: number;
  options?: string;
  storeId: number;
  storeSlug: string;
  storeName: string;
}

interface RJob {
  id: number;
  orderNo: string;
  storeId: number;
  flowType: string;
  status: string;
  customerName: string;
  customerPhone: string;
  address: string;
  notes: string;
  items: RItem[];
  itemCount: number;
  subtotal: number;
  deliveryFee: number;
  total: number;
  paymentMethod: string;
  paymentStatus: string;
  deliveryOtp?: string;
  statusLog?: { status: string; at: string; note?: string }[];
  createdAt: string;
  updatedAt: string;
}

interface RPool {
  id: number;
  orderNo: string;
  storeId: number;
  flowType: string;
  status: string;
  customerName: string;
  customerPhone: string;
  address: string;
  notes: string;
  items: RItem[];
  itemCount: number;
  subtotal: number;
  deliveryFee: number;
  total: number;
  paymentMethod: string;
  paymentStatus: string;
  createdAt: string;
}

interface RData {
  rider: RiderProfile;
  jobs: RJob[];
  pool: RPool[];
  stores: Record<number, { name: string; slug: string; phone: string }>;
  stats: { active: number; delivering: number; completedToday: number; codDue: number };
}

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
  const locationWatchId = useRef<number | null>(null);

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
      }
      prevPoolCount.current = next.pool.length;
      hasLoaded.current = true;
      setData(next);
      setErr(null);
      setLastSynced(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
    },
    [playNewOrderSound]
  );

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

  /* Live rider location sharing — posts lat/lng to the server while a delivery is active */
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
          body: JSON.stringify({ action: "shareLocation", latitude: latitude.toFixed(6), longitude: longitude.toFixed(6) }),
        }).catch(() => undefined);
      },
      () => undefined,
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

  const myActive = data.jobs.filter((j) => ["ready", "on_the_way"].includes(j.status));
  const mine = data.jobs;
  const pool = data.pool;
  const history = data.jobs.filter((j) => j.status === "delivered");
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
                onClick={() => setSharingLocation((s) => !s)}
                className={cn(
                  "tap rounded-full px-3 py-1.5 text-xs font-extrabold transition border",
                  sharingLocation
                    ? "border-emerald-500/60 bg-emerald-50 text-emerald-700 dark:border-emerald-400/40 dark:bg-emerald-500/10 dark:text-emerald-300"
                    : "border-edge bg-surface text-body hover:border-(--km-primary)/40"
                )}
              >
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
              sub="Check back shortly — vendors mark orders ready as they pack."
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
            />
          ))}
        </div>
      )}

      {reportJobId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-(--radius-lg) border border-edge bg-surface p-5 shadow-2xl">
            <h3 className="font-display text-base font-extrabold">Report Delivery Issue</h3>
            <p className="mt-1 text-xs text-quiet">
              Reporting an issue for order. This will be logged and reviewed by the admin team.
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
                placeholder="Additional details for the admin team…"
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

function JobCard({
  job,
  store,
  isHistory,
  busy,
  otp,
  setOtp,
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
  onClaim?: () => void;
  onDeliver?: (otpValue: string) => void;
  onReportIssue?: () => void;
}) {
  const isDelivering = job.status === "on_the_way";
  const isReady = job.status === "ready";
  return (
    <Card key={job.id} className="p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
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
          <p className="mt-1 flex items-center gap-1.5 text-xs text-quiet">
            <Store className="h-3.5 w-3.5" /> {store?.name ?? "Store"} · {timeAgo(job.createdAt)}
          </p>
        </div>
        <span className="price font-display text-lg font-extrabold">{ksh(job.total)}</span>
      </div>

      <div className="mt-3 rounded-(--radius-md) bg-surface2 p-3">
        <p className="text-xs font-extrabold">Customer</p>
        <p className="mt-1 text-sm font-bold">{job.customerName}</p>
        <p className="mt-0.5 flex items-center gap-1.5 text-xs text-quiet">
          <Phone className="h-3.5 w-3.5" /> <a href={`tel:${job.customerPhone}`}>{job.customerPhone}</a>
        </p>
        <p className="mt-1.5 flex items-start gap-1.5 text-xs text-quiet">
          <MapPin className="h-3.5 w-3.5 mt-0.5" /> <span>{job.address || "No address provided"}</span>
        </p>
        {job.notes && <p className="mt-1 text-xs italic text-quiet">Note: “{job.notes}”</p>}
      </div>

      <div className="mt-3 space-y-1.5">
        <p className="text-[10px] font-extrabold uppercase tracking-wider text-quiet">Items ({job.itemCount})</p>
        {job.items.map((it, idx) => (
          <div key={idx} className="flex justify-between text-xs">
            <span>
              <span className="font-bold">{it.qty}x</span> {it.name}
              {it.options && <span className="text-quiet"> ({it.options})</span>}
            </span>
            <span className="price font-bold">{ksh(it.price * it.qty)}</span>
          </div>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-(--radius-sm) border border-edge bg-surface p-2.5 text-xs">
        <div>
          <span className="text-quiet">Subtotal</span> <span className="price font-bold">{ksh(job.subtotal)}</span> ·{" "}
          <span className="text-quiet">Delivery</span> <span className="price font-bold">{ksh(job.deliveryFee)}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="rounded-full bg-mist px-2 py-0.5 text-[10px] font-bold uppercase text-quiet">
            {job.paymentMethod}
          </span>
          <span className="rounded-full bg-mist px-2 py-0.5 text-[10px] font-bold uppercase text-quiet">
            {job.paymentStatus}
          </span>
        </div>
      </div>

      {!isHistory && isReady && (
        <Button full className="mt-3" onClick={onClaim} disabled={busy === job.id}>
          {busy === job.id ? "Claiming…" : "Claim & start delivery"}
        </Button>
      )}

      {!isHistory && isDelivering && (
        <div className="mt-3 space-y-2">
          <div className="flex items-center gap-2 rounded-(--radius-md) border border-edge bg-surface2 p-2.5">
            <KeyRound className="h-4 w-4" style={{ color: "var(--km-primary)" }} />
            <input
              value={otp[job.id] ?? ""}
              onChange={(e) => setOtp((s) => ({ ...s, [job.id]: e.target.value.replace(/\D/g, "").slice(0, 6) }))}
              placeholder="Enter 6-digit delivery code"
              className="w-full bg-transparent text-sm outline-none placeholder:text-faint"
              maxLength={6}
            />
          </div>
          <Button
            full
            onClick={() => onDeliver && onDeliver((otp[job.id] ?? "").trim())}
            disabled={busy === job.id || !(otp[job.id] ?? "").trim()}
          >
            {busy === job.id ? "Verifying…" : "Mark delivered with OTP"}
          </Button>
          <p className="text-center text-[11px] text-quiet">Only hand over when the customer shares the code shown on their order.</p>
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
          <CheckCircle2 className="h-4 w-4" /> Delivered — job complete
        </div>
      )}
    </Card>
  );
}

function Tile({ icon, label, value, sub, hot }: { icon: React.ReactNode; label: string; value: string; sub: string; hot?: boolean }) {
  return (
    <Card className={cn("p-3", hot && "border-amber-200 bg-amber-50/40 dark:border-amber-500/20 dark:bg-amber-500/5")}>
      <div className="flex items-center gap-2">
        <span className={cn("flex h-8 w-8 items-center justify-center rounded-(--radius-sm)", hot ? "bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300" : "tint")}>
          {icon}
        </span>
        <div>
          <p className="price text-base font-extrabold leading-none">{value}</p>
          <p className="text-[10px] font-bold text-quiet">{label}</p>
          <p className="text-[9px] text-faint">{sub}</p>
        </div>
      </div>
    </Card>
  );
}
