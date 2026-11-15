"use client";

import { useState, useEffect, useMemo } from "react";
import { LayoutDashboard, ClipboardList, Bike, Receipt, BadgeCheck, Stethoscope, Layers, Flame, Boxes, Palette, Home, Search, Check, X, AlertTriangle, Clock, Phone, MessageCircle, Eye, RefreshCw, ShieldCheck, TrendingUp, MapPin, Plus, Trash2, Star, ChevronRight, ChevronDown, DollarSign, Inbox, Store as StoreIcon, CheckCircle2, XCircle, AlertCircle, CreditCard, Building, ChefHat, RotateCcw, CalendarCheck, Timer, Download, FileText, Users, HandCoins } from "lucide-react";
import { cn, ksh, timeAgo } from "@/lib/utils";
import { Button, Card, Chip, EmptyState, Field, Notice, Skeleton, SkeletonCircle, SkeletonText, inputCls } from "@/components/ui";
import type { AData, AStore, AHousing, AViewingRequest, AKitchenOrder, AOrder, AConsultation, AListing, ARider } from "./adminTypes";
import { Tile, PanelHead, Input, ColorInput, IconBtn } from "./adminShared";


export function RidersTab({ data, act }: { data: AData; act: (a: string, p?: Record<string, unknown>) => Promise<boolean> }) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [zoneId, setZoneId] = useState(data.zones[0]?.id ? String(data.zones[0].id) : "1");
  const [createAccount, setCreateAccount] = useState(false);
  const [username, setUsername] = useState("");
  const [busy, setBusy] = useState(false);
  const [settleRider, setSettleRider] = useState<ARider | null>(null);
  const [createLogin, setCreateLogin] = useState<ARider | null>(null);
  const [loginUsername, setLoginUsername] = useState("");
  const [zoneFilter, setZoneFilter] = useState("all");

  const totalCodCustody = data.riders.reduce((acc, r) => acc + r.codDue, 0);
  const ridersList = zoneFilter === "all" ? data.riders : data.riders.filter((r) => String(r.zoneId) === zoneFilter);

  return (
    <div className="space-y-4">
      {/* Fleet summary strip */}
      <div className="grid gap-3 sm:grid-cols-4">
        <Tile icon={<Bike className="h-4 w-4" />} label="Fleet Size" value={String(data.riders.length)} sub="Registered riders" />
        <Tile
          icon={<CheckCircle2 className="h-4 w-4" />}
          label="On-Duty Riders"
          value={String(data.riders.filter((r) => r.isActive).length)}
          sub="Available for dispatch"
        />
        <Tile
          icon={<Clock className="h-4 w-4" />}
          label="Active Deliveries"
          value={String(data.riders.reduce((s, r) => s + r.activeJobs, 0))}
          sub="Packages on the road"
        />
        <Tile
          icon={<DollarSign className="h-4 w-4" />}
          label="COD Cash in Custody"
          value={ksh(totalCodCustody)}
          sub="Unremitted rider cash"
          hot={totalCodCustody > 0}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        {/* Riders Table */}
        <Card className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <PanelHead
              title="Boda-Boda Delivery Fleet"
              sub="Riders deliver packages with OTP verification and collect COD payments on behalf of merchants."
            />
            <select
              value={zoneFilter}
              onChange={(e) => setZoneFilter(e.target.value)}
              className="rounded-full border border-edge bg-surface2 px-3 py-1.5 text-xs font-bold outline-none"
            >
              <option value="all">All Zones</option>
              {data.zones.map((z) => (
                <option key={z.id} value={z.id}>
                  {z.name}
                </option>
              ))}
            </select>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-edge text-[10px] font-extrabold uppercase tracking-wider text-quiet">
                  <th className="pb-2">Rider</th>
                  <th className="pb-2">Zone</th>
                  <th className="pb-2">Status</th>
                  <th className="pb-2">Login</th>
                  <th className="pb-2">Active Jobs</th>
                  <th className="pb-2">COD Cash Held</th>
                  <th className="pb-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-edge">
                {ridersList.map((r) => (
                  <tr key={r.id} className="py-2.5">
                    <td className="py-3 font-bold text-body">
                      <div>{r.name}</div>
                      <div className="text-[11px] font-normal text-quiet">{r.phone}</div>
                    </td>
                    <td className="py-3 text-quiet">{r.zoneName}</td>
                    <td className="py-3">
                      <button
                        onClick={() => act("riderToggle", { id: r.id })}
                        className={cn(
                          "tap rounded-full px-2.5 py-0.5 text-[10px] font-extrabold transition",
                          r.isActive
                            ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                            : "bg-mist text-quiet"
                        )}
                      >
                        {r.isActive ? "On Duty" : "Off Duty"}
                      </button>
                    </td>
                    <td className="py-3">
                      {r.userId ? (
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-extrabold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                          Linked
                        </span>
                      ) : (
                        <button
                          onClick={() => {
                            setCreateLogin(r);
                            setLoginUsername(r.name.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, ""));
                          }}
                          className="tap rounded-full bg-mist px-2 py-0.5 text-[10px] font-extrabold text-quiet hover:text-body"
                        >
                          Create login
                        </button>
                      )}
                    </td>
                    <td className="py-3">
                      <span className="font-extrabold price">{r.activeJobs}</span>
                      <span className="text-quiet text-[11px]"> ({r.completedJobs} done)</span>
                    </td>
                    <td className="py-3">
                      <span className={cn("price font-extrabold", r.codDue > 0 ? "text-amber-600 dark:text-amber-400" : "text-quiet")}>
                        {ksh(r.codDue)}
                      </span>
                      {r.codSettled > 0 && (
                        <div className="text-[10px] text-quiet">Settled: {ksh(r.codSettled)}</div>
                      )}
                    </td>
                    <td className="py-3 text-right">
                      {r.codDue > 0 ? (
                        <Button
                          size="sm"
                          variant="outline"
                          className="!py-1 !text-[11px]"
                          onClick={() => setSettleRider(r)}
                        >
                          Settle Cash
                        </Button>
                      ) : (
                        <span className="text-[11px] text-quiet">Cleared</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {ridersList.length === 0 && <EmptyState className="my-6" title="No riders in this zone" sub="Adjust the filter or onboard a new boda rider below." />}
          </div>
        </Card>

        {/* Add Rider Form */}
        <Card className="p-5">
          <PanelHead title="Register Rider" sub="Onboard verified local riders with motorbikes." />
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!name.trim() || !phone.trim()) return;
              if (createAccount && username.trim().length < 3) return;
              setBusy(true);
              const ok = await act("riderAdd", {
                name: name.trim(),
                phone: phone.trim(),
                zoneId: Number(zoneId),
                createAccount,
                username: username.trim().toLowerCase(),
              });
              setBusy(false);
              if (ok) {
                setName("");
                setPhone("");
                setUsername("");
                setCreateAccount(false);
              }
            }}
            className="mt-4 space-y-3 text-xs"
          >
            <div>
              <label className="block text-[10px] font-extrabold uppercase tracking-wider text-quiet">Rider Name</label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. John Mwangi"
                className="admin-in mt-1 w-full"
                required
              />
            </div>
            <div>
              <label className="block text-[10px] font-extrabold uppercase tracking-wider text-quiet">Phone (M-Pesa)</label>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="254711900100"
                className="admin-in mt-1 w-full"
                required
              />
            </div>
            <div>
              <label className="block text-[10px] font-extrabold uppercase tracking-wider text-quiet">Home Zone</label>
              <select
                value={zoneId}
                onChange={(e) => setZoneId(e.target.value)}
                className="admin-in mt-1 w-full font-bold"
              >
                {data.zones.map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.name}
                  </option>
                ))}
              </select>
            </div>
            <label className="flex items-center gap-2 text-xs font-bold text-body">
              <input type="checkbox" checked={createAccount} onChange={(e) => setCreateAccount(e.target.checked)} style={{ accentColor: "var(--km-primary)" }} />
              Create login account for this rider
            </label>
            {createAccount && (
              <div>
                <label className="block text-[10px] font-extrabold uppercase tracking-wider text-quiet">Username</label>
                <input
                  value={username}
                  onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))}
                  placeholder="e.g. john_mwangi"
                  className="admin-in mt-1 w-full"
                />
                <p className="mt-1 text-[10px] text-quiet">This creates a rider login they can use on /login.</p>
              </div>
            )}
            <Button type="submit" full disabled={busy} className="mt-2">
              {busy ? "Registeringâ€¦" : createAccount ? "Add Rider + Create Login" : "Add Boda Rider"}
            </Button>
          </form>
        </Card>
      </div>

      {/* Create Rider Login Modal */}
      {createLogin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-(--radius-lg) border border-edge bg-surface p-5 shadow-2xl">
            <h3 className="font-display text-base font-extrabold">Create Rider Login</h3>
            <p className="mt-1 text-xs text-quiet">
              Create a login account for <strong className="text-body">{createLogin.name}</strong> so they can access /rider.
            </p>
            <div className="mt-3">
              <label className="block text-[10px] font-extrabold uppercase tracking-wider text-quiet">Username</label>
              <input
                value={loginUsername}
                onChange={(e) => setLoginUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))}
                className="admin-in mt-1 w-full"
              />
              <p className="mt-1 text-[10px] text-quiet">Phone: {createLogin.phone}</p>
            </div>
            <div className="mt-4 flex gap-2">
              <Button
                full
                disabled={loginUsername.length < 3}
                onClick={async () => {
                  const ok = await act("riderCreateAccount", { id: createLogin.id, username: loginUsername.trim().toLowerCase() });
                  if (ok) setCreateLogin(null);
                }}
              >
                Create Account
              </Button>
              <Button variant="outline" onClick={() => setCreateLogin(null)}>
                Cancel
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Settle COD Remittance Modal */}
      {settleRider && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-(--radius-lg) border border-edge bg-surface p-5 shadow-2xl">
            <h3 className="font-display text-base font-extrabold">Settle Rider Cash Handover</h3>
            <p className="mt-1 text-xs text-quiet">
              Record that rider <strong className="text-body">{settleRider.name}</strong> turned in their cash on delivery receipts to the store/hub.
            </p>
            <div className="mt-3 rounded-(--radius-sm) bg-surface2 p-3 border border-edge">
              <div className="flex justify-between text-xs">
                <span>Lifetime COD Handled:</span>
                <span className="price font-bold">{ksh(settleRider.codCollected)}</span>
              </div>
              <div className="flex justify-between text-xs mt-1">
                <span>Currently Owed:</span>
                <span className="price font-extrabold text-amber-600 dark:text-amber-400">{ksh(settleRider.codDue)}</span>
              </div>
            </div>

            <div className="mt-4 flex gap-2">
              <Button
                full
                onClick={async () => {
                  const ok = await act("riderSettleCod", { id: settleRider.id, amount: settleRider.codCollected });
                  if (ok) setSettleRider(null);
                }}
              >
                Confirm Full Cash Clearance
              </Button>
              <Button variant="outline" onClick={() => setSettleRider(null)}>
                Cancel
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ================= TAB 5: RECONCILIATION & PAYOUTS LEDGER ================= */



