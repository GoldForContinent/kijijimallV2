"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  BadgeCheck,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  KeyRound,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserCog,
  X,
} from "lucide-react";
import { cn, ksh, timeAgo } from "@/lib/utils";
import { Badge, Button, Card, EmptyState, Notice, Skeleton } from "@/components/ui";

/* ==========================================================================
   User Management.

   Everything on this screen is the admin's answer to "who is this person and
   what do they need?". The list is paged and filtered in SQL (never the whole
   table in the browser), and the drawer shows one account in full: profile,
   what they own, what they have ordered, and whether they have been signing
   in successfully.
   ========================================================================== */

type Role = "customer" | "vendor" | "rider" | "admin" | "landlord";
type Status = "active" | "suspended" | "banned" | "deleted";

interface AUser {
  id: number;
  name: string;
  email: string | null;
  phone: string;
  username: string | null;
  role: Role;
  status: Status;
  statusReason: string | null;
  suspendedUntil: string | null;
  isVerified: boolean;
  mustChangePassword: boolean;
  hasPassword: boolean;
  lastLoginAt: string | null;
  failedLoginCount: number;
  createdAt: string;
  anonymisedAt: string | null;
  orderCount: number;
}

interface Summary {
  total: number;
  active: number;
  suspended: number;
  banned: number;
  deleted: number;
  noPassword: number;
  verified: number;
  newThisWeek: number;
}

interface UserDetail {
  user: AUser & { statusReason: string | null; lastLoginAt: string | null };
  stores: { id: number; name: string; slug: string; status: string; isVerified: boolean; isOpen: boolean; createdAt: string }[];
  rider: { id: number; name: string; phone: string; isActive: boolean; jobsCount: number } | null;
  orders: {
    total: number;
    spend: number;
    rows: { id: number; orderNo: string; total: number; status: string; paymentStatus: string; paymentMethod: string; createdAt: string }[];
  };
  reviews: {
    store: { id: number; storeId: number; rating: number; comment: string | null; isHidden: boolean; createdAt: string }[];
    product: { id: number; productId: number; rating: number; comment: string | null; isHidden: boolean; createdAt: string }[];
  };
  listings: { id: number; title: string; kind: string; price: number; isActive: boolean; createdAt: string }[];
  consultations: { id: number; kind: string; status: string; createdAt: string }[];
  notifications: { total: number; unread: number };
  logins: { id: number; identifier: string; ip: string | null; success: boolean; createdAt: string }[];
  audit: { id: number; actorName: string; action: string; meta: Record<string, unknown>; createdAt: string }[];
}

const ROLES: Role[] = ["customer", "vendor", "rider", "landlord", "admin"];

const STATUS_TONE: Record<Status, "positive" | "warn" | "danger" | "neutral"> = {
  active: "positive",
  suspended: "warn",
  banned: "danger",
  deleted: "neutral",
};

function randomPassword() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
  const bytes = new Uint8Array(14);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
}

export function UsersTab({
  adminId,
  act,
}: {
  adminId: number;
  act: (action: string, payload?: Record<string, unknown>, refreshAll?: boolean) => Promise<boolean>;
}) {
  const [q, setQ] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");
  const [role, setRole] = useState("all");
  const [status, setStatus] = useState("all");
  const [hasPassword, setHasPassword] = useState("all");
  const [verified, setVerified] = useState("all");
  const [sort, setSort] = useState("newest");
  const [page, setPage] = useState(1);

  const [rows, setRows] = useState<AUser[]>([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [selected, setSelected] = useState<number[]>([]);
  const [openId, setOpenId] = useState<number | null>(null);

  /* debounce the search box so every keystroke doesn't hit the database */
  useEffect(() => {
    const t = setTimeout(() => {
      setLoading(true);
      setDebouncedQ(q);
      setPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [q]);

  const query = useMemo(() => {
    const p = new URLSearchParams();
    p.set("page", String(page));
    p.set("pageSize", "25");
    if (debouncedQ) p.set("q", debouncedQ);
    if (role !== "all") p.set("role", role);
    if (status !== "all") p.set("status", status);
    if (hasPassword !== "all") p.set("hasPassword", hasPassword);
    if (verified !== "all") p.set("verified", verified);
    p.set("sort", sort);
    return p.toString();
  }, [page, debouncedQ, role, status, hasPassword, verified, sort]);

  const fetchUsers = useCallback(async () => {
    const res = await fetch(`/api/admin/users?${query}`, { cache: "no-store" });
    return res.json();
  }, [query]);

  const applyRows = useCallback((json: { ok: boolean; error?: string; data?: any }) => {
    if (!json?.ok || !json.data) {
      setErr(json?.error ?? "Could not load accounts");
      setLoading(false);
      return;
    }
    setRows(json.data.rows);
    setTotal(json.data.total);
    setPages(json.data.pages);
    setSummary(json.data.summary);
    setErr(null);
    setLoading(false);
  }, []);

  /* Manual refresh after an action. */
  const load = useCallback(async () => {
    try {
      applyRows(await fetchUsers());
    } catch {
      setErr("Could not load accounts");
      setLoading(false);
    }
  }, [fetchUsers, applyRows]);

  useEffect(() => {
    let cancelled = false;
    fetchUsers()
      .then((json) => {
        if (cancelled) return;
        applyRows(json);
      })
      .catch(() => {
        if (cancelled) return;
        setErr("Could not load accounts");
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [fetchUsers, applyRows]);

  const exportCsv = () => {
    const p = new URLSearchParams(query);
    p.set("export", "csv");
    window.open(`/api/admin/users?${p.toString()}`, "_blank");
  };

  const run = async (action: string, payload: Record<string, unknown>) => {
    const ok = await act(action, payload, false);
    if (ok) {
      await load();
      setSelected([]);
    }
    return ok;
  };

  const bulk = async (op: string) => {
    if (selected.length === 0) return;
    const reason =
      op === "suspend" || op === "ban"
        ? window.prompt(`Reason for ${op === "suspend" ? "suspending" : "banning"} ${selected.length} account(s)?`) ?? ""
        : "";
    if ((op === "suspend" || op === "ban") && reason.trim().length < 3) return;
    await run("userBulk", { ids: selected, op, reason: reason.trim() || undefined });
  };

  const allChecked = rows.length > 0 && rows.every((r) => selected.includes(r.id));

  return (
    <>
      {/* ---------- headline ---------- */}
      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
        <Stat label="Accounts" value={summary?.total ?? 0} />
        <Stat label="Active" value={summary?.active ?? 0} tone="text-emerald-600" />
        <Stat label="Suspended" value={summary?.suspended ?? 0} tone="text-amber-600" />
        <Stat label="Banned" value={summary?.banned ?? 0} tone="text-rose-600" />
        <Stat label="No password" value={summary?.noPassword ?? 0} />
        <Stat label="Verified" value={summary?.verified ?? 0} tone="text-emerald-600" />
        <Stat label="New (7d)" value={summary?.newThisWeek ?? 0} />
      </div>

      <Card className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-extrabold">Accounts</h3>
            <p className="mt-0.5 text-xs text-quiet">
              Search, suspend, verify and edit every account on the platform. Everything here is written to the
              audit log.
            </p>
          </div>
          <Button size="sm" variant="outline" onClick={exportCsv}>
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </Button>
        </div>

        {/* ---------- filters ---------- */}
        <div className="mt-4 grid gap-2 md:grid-cols-[1fr_auto_auto_auto_auto_auto]">
          <div className="flex items-center gap-2 rounded-full border border-edge bg-surface2 px-3.5 py-1.5">
            <Search className="h-4 w-4 text-faint" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Name, email, phone or username…"
              className="w-full bg-transparent text-xs font-medium outline-none placeholder:text-faint"
            />
            {q && (
              <button onClick={() => setQ("")} aria-label="Clear search" className="text-faint hover:text-body">
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <FilterSelect value={role} onChange={(v) => { setLoading(true); setRole(v); setPage(1); }} options={[["all", "All roles"], ...ROLES.map((r) => [r, r] as [string, string])]} />
          <FilterSelect value={status} onChange={(v) => { setLoading(true); setStatus(v); setPage(1); }} options={[["all", "Any status"], ["active", "Active"], ["suspended", "Suspended"], ["banned", "Banned"], ["deleted", "Deleted"]]} />
          <FilterSelect value={hasPassword} onChange={(v) => { setLoading(true); setHasPassword(v); setPage(1); }} options={[["all", "Any login"], ["yes", "Has password"], ["no", "No password"]]} />
          <FilterSelect value={verified} onChange={(v) => { setLoading(true); setVerified(v); setPage(1); }} options={[["all", "Any verification"], ["yes", "Verified"], ["no", "Unverified"]]} />
          <FilterSelect value={sort} onChange={(v) => { setLoading(true); setSort(v); setPage(1); }} options={[["newest", "Newest"], ["oldest", "Oldest"], ["name", "Name"], ["lastLogin", "Last login"], ["orders", "Most orders"]]} />
        </div>

        {/* ---------- bulk bar ---------- */}
        {selected.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2 rounded-(--radius-md) border border-(--km-primary)/30 bg-(--km-primary)/5 px-3.5 py-2.5">
            <span className="text-xs font-extrabold">{selected.length} selected</span>
            <div className="flex flex-wrap gap-1.5">
              <Button size="sm" variant="outline" onClick={() => bulk("suspend")}>Suspend</Button>
              <Button size="sm" variant="outline" onClick={() => bulk("ban")}>Ban</Button>
              <Button size="sm" variant="outline" onClick={() => bulk("restore")}>Restore</Button>
              <Button size="sm" variant="outline" onClick={() => bulk("verify")}>Verify</Button>
              <Button size="sm" variant="ghost" onClick={() => setSelected([])}>Clear</Button>
            </div>
          </div>
        )}

        {err && (
          <Notice icon={<AlertTriangle className="h-4 w-4" />} className="mt-3">
            {err}
          </Notice>
        )}

        {/* ---------- table ---------- */}
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-edge">
                <th className="pb-2 w-8">
                  <input
                    type="checkbox"
                    checked={allChecked}
                    onChange={(e) => setSelected(e.target.checked ? rows.map((r) => r.id) : [])}
                    aria-label="Select all on this page"
                  />
                </th>
                <th className="pb-2 text-left text-[10px] font-extrabold uppercase tracking-wider text-quiet">Account</th>
                <th className="pb-2 text-left text-[10px] font-extrabold uppercase tracking-wider text-quiet">Role</th>
                <th className="pb-2 text-left text-[10px] font-extrabold uppercase tracking-wider text-quiet">Status</th>
                <th className="pb-2 text-left text-[10px] font-extrabold uppercase tracking-wider text-quiet">Orders</th>
                <th className="pb-2 text-left text-[10px] font-extrabold uppercase tracking-wider text-quiet">Last login</th>
                <th className="pb-2 text-left text-[10px] font-extrabold uppercase tracking-wider text-quiet">Joined</th>
                <th className="pb-2" />
              </tr>
            </thead>
            <tbody className="divide-y divide-edge">
              {loading && (
                <tr>
                  <td colSpan={8} className="py-6">
                    <Skeleton className="h-8 w-full" />
                  </td>
                </tr>
              )}
              {!loading && rows.length === 0 && (
                <tr>
                  <td colSpan={8} className="h-28 flex items-center justify-center">
                    <EmptyState className="my-0" title="No accounts match" sub="Try a different search or filter." />
                  </td>
                </tr>
              )}
              {!loading &&
                rows.map((u) => (
                  <tr key={u.id} className="hover:bg-mist/30">
                    <td className="py-2.5">
                      <input
                        type="checkbox"
                        checked={selected.includes(u.id)}
                        onChange={(e) =>
                          setSelected((prev) => (e.target.checked ? [...prev, u.id] : prev.filter((id) => id !== u.id)))
                        }
                        aria-label={`Select ${u.name}`}
                      />
                    </td>
                    <td className="py-2.5">
                      <button onClick={() => setOpenId(u.id)} className="text-left hover:underline">
                        <span className="font-extrabold text-body">{u.name}</span>
                        <span className="block text-[11px] text-quiet">
                          {u.email ?? u.phone}
                          {u.username ? ` · @${u.username}` : ""}
                        </span>
                      </button>
                    </td>
                    <td className="py-2.5">
                      <Badge tone={u.role === "admin" ? "ink" : "neutral"}>{u.role}</Badge>
                    </td>
                    <td className="py-2.5">
                      <div className="flex flex-wrap items-center gap-1">
                        <Badge tone={STATUS_TONE[u.status]}>{u.status}</Badge>
                        {u.isVerified && <Badge tone="positive">verified</Badge>}
                        {!u.hasPassword && <Badge tone="warn">no password</Badge>}
                        {u.mustChangePassword && <Badge tone="warn">must reset</Badge>}
                      </div>
                    </td>
                    <td className="py-2.5 font-bold">{u.orderCount}</td>
                    <td className="py-2.5 text-quiet">
                      {u.lastLoginAt ? timeAgo(u.lastLoginAt) : "never"}
                      {u.failedLoginCount > 0 && (
                        <span className="block text-[10px] text-rose-600">{u.failedLoginCount} failed</span>
                      )}
                    </td>
                    <td className="py-2.5 text-quiet">{timeAgo(u.createdAt)}</td>
                    <td className="py-2.5 text-right">
                      <Button size="sm" variant="ghost" onClick={() => setOpenId(u.id)}>
                        Manage
                      </Button>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>

        {/* ---------- pagination ---------- */}
        <div className="mt-3 flex items-center justify-between text-xs text-quiet">
          <span>
            {total === 0 ? "No accounts" : `${(page - 1) * 25 + 1}–${Math.min(page * 25, total)} of ${total}`}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => { setLoading(true); setPage((p) => Math.max(1, p - 1)); }}
              disabled={page <= 1}
              className="tap rounded-full border border-edge p-1.5 disabled:opacity-40"
              aria-label="Previous page"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <span className="px-1 font-bold">
              Page {page} of {pages}
            </span>
            <button
              onClick={() => { setLoading(true); setPage((p) => Math.min(pages, p + 1)); }}
              disabled={page >= pages}
              className="tap rounded-full border border-edge p-1.5 disabled:opacity-40"
              aria-label="Next page"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </Card>

      {openId !== null && (
        <UserDrawer
          userId={openId}
          adminId={adminId}
          onClose={() => setOpenId(null)}
          act={act}
          onChanged={load}
        />
      )}
    </>
  );
}

/* ---------------- drawer ---------------- */

function UserDrawer({
  userId,
  adminId,
  onClose,
  act,
  onChanged,
}: {
  userId: number;
  adminId: number;
  onClose: () => void;
  act: (action: string, payload?: Record<string, unknown>, refreshAll?: boolean) => Promise<boolean>;
  onChanged: () => void;
}) {
  const [detail, setDetail] = useState<UserDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [mode, setMode] = useState<"" | "status" | "password" | "edit" | "role">("");
  const [reason, setReason] = useState("");
  const [days, setDays] = useState("7");
  const [tempPassword, setTempPassword] = useState("");
  const [form, setForm] = useState({ name: "", email: "", phone: "", username: "" });
  const [newRole, setNewRole] = useState<Role>("customer");
  const [copied, setCopied] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  const fetchDetail = useCallback(async () => {
    const res = await fetch(`/api/admin/users/${userId}`, { cache: "no-store" });
    return res.json();
  }, [userId]);

  const applyDetail = useCallback((json: { ok: boolean; error?: string; data?: any }) => {
    if (!json?.ok || !json.data) {
      setErr(json?.error ?? "Could not load that account");
      setLoading(false);
      return;
    }
    setDetail(json.data);
    setForm({
      name: json.data.user.name,
      email: json.data.user.email ?? "",
      phone: json.data.user.phone,
      username: json.data.user.username ?? "",
    });
    setNewRole(json.data.user.role);
    setErr(null);
    setLoading(false);
  }, []);

  const load = useCallback(async () => {
    try {
      applyDetail(await fetchDetail());
    } catch {
      setErr("Could not load that account");
      setLoading(false);
    }
  }, [fetchDetail, applyDetail]);

  useEffect(() => {
    let cancelled = false;
    fetchDetail()
      .then((json) => {
        if (cancelled) return;
        applyDetail(json);
      })
      .catch(() => {
        if (cancelled) return;
        setErr("Could not load that account");
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [fetchDetail, applyDetail]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const run = async (action: string, payload: Record<string, unknown>) => {
    const ok = await act(action, payload, false);
    if (ok) {
      await load();
      onChanged();
      setMode("");
      setReason("");
    }
    return ok;
  };

  const u = detail?.user;

  return (
    <div className="fixed inset-0 z-[70] flex justify-end">
      <button className="absolute inset-0 bg-ink/40 backdrop-blur-[2px]" onClick={onClose} aria-label="Close" />
      <div
        ref={panelRef}
        className="relative z-10 h-full w-full max-w-xl overflow-y-auto border-l border-edge bg-surface px-5 pb-10 pt-4 shadow-2xl"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 bg-surface pb-3">
          <div className="min-w-0">
            <p className="eyebrow">Account</p>
            <h3 className="font-display text-lg font-extrabold tracking-tight">{u?.name ?? "Loading…"}</h3>
          </div>
          <button onClick={onClose} aria-label="Close" className="tap rounded-full border border-edge p-1.5 text-quiet hover:text-body">
            <X className="h-4 w-4" />
          </button>
        </div>

        {err && (
          <Notice icon={<AlertTriangle className="h-4 w-4" />} className="mb-3">
            {err}
          </Notice>
        )}
        {loading && !detail && (
          <div className="space-y-2">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-32 w-full" />
          </div>
        )}

        {u && (
          <div className="space-y-4">
            {/* summary */}
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge tone={u.role === "admin" ? "ink" : "neutral"}>{u.role}</Badge>
              <Badge tone={STATUS_TONE[u.status]}>{u.status}</Badge>
              {u.isVerified && <Badge tone="positive">verified</Badge>}
              {u.mustChangePassword && <Badge tone="warn">must change password</Badge>}
              {u.anonymisedAt && <Badge tone="neutral">anonymised</Badge>}
            </div>

            {u.statusReason && (
              <Notice icon={<AlertTriangle className="h-4 w-4" />} tone="warn">
                {u.statusReason}
                {u.suspendedUntil ? ` — lifts ${new Date(u.suspendedUntil).toLocaleDateString()}` : ""}
              </Notice>
            )}

            <Card className="p-4">
              <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
                <Detail label="Email" value={u.email ?? "—"} />
                <Detail label="Phone" value={u.phone} />
                <Detail label="Username" value={u.username ? `@${u.username}` : "—"} />
                <Detail label="Has password" value={u.hasPassword ? "Yes" : "No (demo account)"} />
                <Detail label="Joined" value={new Date(u.createdAt).toLocaleDateString()} />
                <Detail label="Last login" value={u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleString() : "never"} />
                <Detail label="Failed logins" value={String(u.failedLoginCount)} />
                <Detail label="Orders" value={String(detail?.orders.total ?? 0)} />
              </div>
            </Card>

            {/* actions */}
            {u.id !== adminId && (
              <Card className="p-4">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-quiet">Actions</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" onClick={() => setMode(mode === "status" ? "" : "status")}>
                    <ShieldAlert className="h-3.5 w-3.5" />
                    {u.status === "active" ? "Suspend / ban" : "Restore access"}
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setMode(mode === "role" ? "" : "role")}>
                    <UserCog className="h-3.5 w-3.5" />
                    Change role
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setMode(mode === "password" ? "" : "password")}>
                    <KeyRound className="h-3.5 w-3.5" />
                    Temporary password
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setMode(mode === "edit" ? "" : "edit")}>
                    Edit profile
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => run("userVerify", { id: u.id, verified: !u.isVerified })}
                  >
                    <BadgeCheck className="h-3.5 w-3.5" />
                    {u.isVerified ? "Remove verification" : "Mark verified"}
                  </Button>
                </div>

                {mode === "status" && (
                  <div className="mt-3 rounded-(--radius-md) border border-edge bg-surface2 p-3">
                    {u.status === "active" ? (
                      <>
                        <label className="text-[11px] font-extrabold uppercase tracking-wider text-quiet">Reason</label>
                        <input
                          value={reason}
                          onChange={(e) => setReason(e.target.value)}
                          placeholder="Why is this account being restricted?"
                          className="mt-1.5 w-full rounded-(--radius-sm) border border-edge bg-surface px-3 py-2 text-xs outline-none focus:border-(--km-primary)"
                        />
                        <label className="mt-2 block text-[11px] font-extrabold uppercase tracking-wider text-quiet">
                          Suspension length (days, blank = indefinite)
                        </label>
                        <input
                          value={days}
                          onChange={(e) => setDays(e.target.value)}
                          inputMode="numeric"
                          className="mt-1.5 w-32 rounded-(--radius-sm) border border-edge bg-surface px-3 py-2 text-xs outline-none focus:border-(--km-primary)"
                        />
                        <div className="mt-3 flex gap-2">
                          <Button
                            size="sm"
                            onClick={() =>
                              run("userStatus", {
                                id: u.id,
                                status: "suspended",
                                reason: reason.trim(),
                                days: Number(days) || 0,
                              })
                            }
                          >
                            Suspend
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => run("userStatus", { id: u.id, status: "banned", reason: reason.trim() })}
                          >
                            Ban permanently
                          </Button>
                        </div>
                        <p className="mt-2 text-[10px] text-faint">
                          Restricting an account signs it out of every device immediately.
                        </p>
                      </>
                    ) : (
                      <>
                        <p className="text-xs text-quiet">Give this account access back.</p>
                        <Button size="sm" className="mt-2" onClick={() => run("userStatus", { id: u.id, status: "active" })}>
                          <Check className="h-3.5 w-3.5" />
                          Restore access
                        </Button>
                      </>
                    )}
                  </div>
                )}

                {mode === "role" && (
                  <div className="mt-3 rounded-(--radius-md) border border-edge bg-surface2 p-3">
                    <label className="text-[11px] font-extrabold uppercase tracking-wider text-quiet">Role</label>
                    <select
                      value={newRole}
                      onChange={(e) => setNewRole(e.target.value as Role)}
                      className="mt-1.5 w-full rounded-(--radius-sm) border border-edge bg-surface px-3 py-2 text-xs outline-none focus:border-(--km-primary)"
                    >
                      {ROLES.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                    <Button size="sm" className="mt-2" onClick={() => run("userRole", { id: u.id, role: newRole })}>
                      Save role
                    </Button>
                    <p className="mt-2 text-[10px] text-faint">
                      The role is read from the database on every request, so the change applies immediately.
                    </p>
                  </div>
                )}

                {mode === "password" && (
                  <div className="mt-3 rounded-(--radius-md) border border-edge bg-surface2 p-3">
                    <p className="text-xs text-quiet">
                      There is no email provider yet, so set a temporary password here and pass it on. The account is
                      signed out everywhere and must change it at next sign-in.
                    </p>
                    <div className="mt-2 flex gap-2">
                      <input
                        value={tempPassword}
                        onChange={(e) => setTempPassword(e.target.value)}
                        className="flex-1 rounded-(--radius-sm) border border-edge bg-surface px-3 py-2 font-mono text-xs outline-none focus:border-(--km-primary)"
                      />
                      <Button size="sm" variant="outline" onClick={() => setTempPassword(randomPassword())}>
                        Generate
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          navigator.clipboard?.writeText(tempPassword);
                          setCopied(true);
                          setTimeout(() => setCopied(false), 1500);
                        }}
                        aria-label="Copy password"
                      >
                        {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      </Button>
                    </div>
                    <Button
                      size="sm"
                      className="mt-2"
                      disabled={tempPassword.length < 8}
                      onClick={() => run("userPasswordReset", { id: u.id, password: tempPassword })}
                    >
                      Set temporary password
                    </Button>
                    <p className="mt-2 text-[10px] text-faint">The password itself is never written to the audit log.</p>
                  </div>
                )}

                {mode === "edit" && (
                  <div className="mt-3 space-y-2 rounded-(--radius-md) border border-edge bg-surface2 p-3">
                    {(
                      [
                        ["name", "Full name"],
                        ["email", "Email"],
                        ["phone", "Phone"],
                        ["username", "Username"],
                      ] as const
                    ).map(([key, label]) => (
                      <div key={key}>
                        <label className="text-[11px] font-extrabold uppercase tracking-wider text-quiet">{label}</label>
                        <input
                          value={form[key]}
                          onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
                          className="mt-1 w-full rounded-(--radius-sm) border border-edge bg-surface px-3 py-2 text-xs outline-none focus:border-(--km-primary)"
                        />
                      </div>
                    ))}
                    <Button size="sm" onClick={() => run("userEdit", { id: u.id, ...form })}>
                      Save changes
                    </Button>
                    <p className="text-[10px] text-faint">
                      Phone and email are checked for duplicates before they are saved.
                    </p>
                  </div>
                )}
              </Card>
            )}

            {/* what they own */}
            {(detail?.stores.length || detail?.rider) && (
              <Card className="p-4">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-quiet">Owns</p>
                <div className="mt-2 space-y-1.5">
                  {detail?.stores.map((s) => (
                    <div key={s.id} className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold">{s.name}</span>
                      <span className="flex items-center gap-1.5">
                        <Badge tone={s.status === "approved" ? "positive" : "warn"}>{s.status}</Badge>
                        <span className="text-quiet">{s.isOpen ? "open" : "closed"}</span>
                      </span>
                    </div>
                  ))}
                  {detail?.rider && (
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold">Rider · {detail.rider.name}</span>
                      <span className="text-quiet">{detail.rider.jobsCount} jobs</span>
                    </div>
                  )}
                </div>
              </Card>
            )}

            {/* orders */}
            <Card className="p-4">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-quiet">Orders</p>
                <span className="text-xs font-bold">{detail?.orders.total ?? 0} · {ksh(detail?.orders.spend ?? 0)}</span>
              </div>
              <div className="mt-2 space-y-1.5">
                {detail?.orders.rows.slice(0, 8).map((o) => (
                  <div key={o.id} className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-mono text-[11px]">{o.orderNo}</span>
                    <span className="flex items-center gap-2">
                      <span className="text-quiet">{timeAgo(o.createdAt)}</span>
                      <span className="font-bold">{ksh(o.total)}</span>
                      <Badge tone={o.status === "delivered" ? "positive" : o.status === "cancelled" ? "danger" : "neutral"}>
                        {o.status}
                      </Badge>
                    </span>
                  </div>
                ))}
                {detail?.orders.rows.length === 0 && <p className="text-xs text-quiet">No orders yet.</p>}
              </div>
            </Card>

            {/* activity */}
            <Card className="p-4">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-quiet">Sign-in activity</p>
              <div className="mt-2 space-y-1">
                {detail?.logins.slice(0, 8).map((l) => (
                  <div key={l.id} className="flex items-center justify-between gap-2 text-xs">
                    <span className={l.success ? "text-body" : "text-rose-600"}>
                      {l.success ? "Success" : "Failed"} · {l.identifier}
                    </span>
                    <span className="text-quiet">{l.ip ?? "—"} · {timeAgo(l.createdAt)}</span>
                  </div>
                ))}
                {detail?.logins.length === 0 && <p className="text-xs text-quiet">No sign-in attempts recorded yet.</p>}
              </div>
            </Card>

            {(detail?.reviews.store.length || detail?.reviews.product.length) && (
              <Card className="p-4">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-quiet">Reviews</p>
                <div className="mt-2 space-y-1.5">
                  {detail?.reviews.store.map((r) => (
                    <div key={`s${r.id}`} className="text-xs">
                      <span className="font-bold">{r.rating / 10}★</span>{" "}
                      <span className="text-quiet">{r.comment ?? "no comment"}</span>
                      {r.isHidden && <Badge tone="warn">hidden</Badge>}
                    </div>
                  ))}
                  {detail?.reviews.product.map((r) => (
                    <div key={`p${r.id}`} className="text-xs">
                      <span className="font-bold">{r.rating / 10}★</span>{" "}
                      <span className="text-quiet">product · {r.comment ?? "no comment"}</span>
                    </div>
                  ))}
                </div>
              </Card>
            )}

            {detail?.audit.length ? (
              <Card className="p-4">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-quiet">Admin actions on this account</p>
                <div className="mt-2 space-y-1">
                  {detail.audit.map((a) => (
                    <div key={a.id} className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold">{a.action}</span>
                      <span className="text-quiet">
                        {a.actorName} · {timeAgo(a.createdAt)}
                      </span>
                    </div>
                  ))}
                </div>
              </Card>
            ) : null}

            {/* danger zone */}
            {u.id !== adminId && (
              <Card className="border-rose-200 p-4 dark:border-rose-500/30">
                <p className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-rose-600">
                  <ShieldAlert className="h-3.5 w-3.5" />
                  Danger zone
                </p>
                <div className="mt-2 space-y-2 text-xs text-quiet">
                  <p>
                    <strong className="text-body">Anonymise</strong> strips the personal data and closes the account
                    while keeping the orders, so the books stay correct.
                  </p>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={async () => {
                      if (window.confirm(`Anonymise ${u.name}? Their name, email and phone will be erased.`)) {
                        await run("userAnonymise", { id: u.id });
                      }
                    }}
                  >
                    Anonymise account
                  </Button>
                  <p className="pt-2">
                    <strong className="text-body">Delete permanently</strong> removes the account row. Orders stay
                    (their link is cleared) but anything else the account owned goes with it.
                  </p>
                  <Button
                    size="sm"
                    variant="outline"
                    className="!text-rose-600"
                    onClick={async () => {
                      if (window.confirm(`Delete ${u.name} permanently? This cannot be undone.`)) {
                        await run("userDelete", { id: u.id });
                        onClose();
                      }
                    }}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete account
                  </Button>
                </div>
              </Card>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------------- small pieces ---------------- */

function Stat({ label, value, tone }: { label: string; value: number; tone?: string }) {
  return (
    <Card className="p-3">
      <p className={cn("price font-display text-xl font-extrabold leading-none", tone)}>{value}</p>
      <p className="mt-1 text-[10px] font-extrabold uppercase tracking-wider text-quiet">{label}</p>
    </Card>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[10px] font-extrabold uppercase tracking-wider text-faint">{label}</p>
      <p className="mt-0.5 font-medium text-body">{value}</p>
    </div>
  );
}

function FilterSelect({
  value,
  onChange,
  options,
}: {
  value: string;
  onChange: (v: string) => void;
  options: string[][];
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="rounded-full border border-edge bg-surface2 px-3 py-2 text-xs font-bold outline-none focus:border-(--km-primary)"
    >
      {options.map(([v, label]) => (
        <option key={v} value={v}>
          {label}
        </option>
      ))}
    </select>
  );
}
