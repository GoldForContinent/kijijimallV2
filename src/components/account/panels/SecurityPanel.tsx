"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { User2, MapPin, Heart, Package, Bell, Settings, LogOut, ChevronRight, Phone, Mail, Star, X, Store, Building, Bike, ShieldCheck, Menu, Plus, Flag, CalendarDays, Check, Loader2, KeyRound, Trash2, Eye, EyeOff, Lock } from "lucide-react";
import { Badge, Button, Card, Field, Notice, inputCls } from "@/components/ui";
import { cn } from "@/lib/utils";
import { formatDob, isAdultDob, isValidEmail, maxDobForAdult, SEX_OPTIONS } from "@/lib/identity";
import { useCart } from "@/components/cart/CartContext";
import { useWishlist } from "@/components/wishlist/WishlistContext";
import type { ProfileUser } from "../accountTypes";
import { AdminMfaCard } from "./AdminMfaCard";


export function SecurityPanel({
  user,
  mfaRequired = false,
}: {
  user: ProfileUser;
  mfaRequired?: boolean;
}) {
  /* ---- change password ---- */
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pwError, setPwError] = useState<string | null>(null);
  const [pwSaved, setPwSaved] = useState(false);

  const pwReady = next.length >= 8 && next === confirm;

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    if (!pwReady) return;
    setBusy(true);
    setPwError(null);
    setPwSaved(false);
    try {
      const res = await fetch("/api/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword: current, newPassword: next }),
      });
      const json = await res.json();
      if (!json.ok) {
        setPwError(json.error ?? "Could not change your password.");
        return;
      }
      setCurrent("");
      setNext("");
      setConfirm("");
      setPwSaved(true);
    } catch {
      setPwError("Network problem. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  /* ---- delete account ---- */
  const [openDelete, setOpenDelete] = useState(false);
  const [typing, setTyping] = useState("");
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleted, setDeleted] = useState(false);

  const confirmed = typing === user.name || typing === "DELETE";

  async function deleteAccount() {
    if (!confirmed) return;
    setDeleteBusy(true);
    setDeleteError(null);
    try {
      const res = await fetch("/api/password", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmation: typing }),
      });
      const json = await res.json();
      if (!json.ok) {
        setDeleteError(json.error ?? "Could not delete your account.");
        return;
      }
      setDeleted(true);
      window.location.href = "/";
    } catch {
      setDeleteError("Network problem. Check your connection and try again.");
    } finally {
      setDeleteBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      {user.role === "admin" && <AdminMfaCard required={mfaRequired} />}

      {/* change password */}
      <Card className="p-6">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full tint-brand">
            <KeyRound className="h-5 w-5" />
          </span>
          <div>
            <h2 className="font-display text-lg font-extrabold">Change password</h2>
            <p className="mt-0.5 text-xs text-quiet">
              Use a new password you don&apos;t reuse anywhere else. You&apos;ll stay signed in.
            </p>
          </div>
        </div>

        <form onSubmit={changePassword} className="mt-5 grid gap-4 sm:grid-cols-3">
          <Field label="Current password">
            <div className="relative">
              <Lock className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" />
              <input
                type={show ? "text" : "password"}
                value={current}
                onChange={(e) => setCurrent(e.target.value)}
                className={cn(inputCls, "pl-11")}
                placeholder="••••••••"
                autoComplete="current-password"
              />
            </div>
          </Field>

          <Field label="New password">
            <input
              type={show ? "text" : "password"}
              value={next}
              onChange={(e) => setNext(e.target.value)}
              className={inputCls}
              placeholder="At least 8 characters"
              autoComplete="new-password"
            />
            <p className={cn("mt-1 text-[10px]", next && next.length < 8 ? "text-rose-600 dark:text-rose-400" : "text-faint")}>
              At least 8 characters.
            </p>
          </Field>

          <Field label="Confirm new password">
            <div className="relative">
              <input
                type={show ? "text" : "password"}
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                className={cn(inputCls, "pr-11")}
                placeholder="••••••••"
                autoComplete="new-password"
              />
              <button
                type="button"
                onClick={() => setShow((v) => !v)}
                className="tap absolute right-4 top-1/2 -translate-y-1/2 text-faint transition hover:text-body"
                aria-label={show ? "Hide passwords" : "Show passwords"}
              >
                {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {confirm && confirm !== next && (
              <p className="mt-1 text-[10px] text-rose-600 dark:text-rose-400">Passwords don&apos;t match.</p>
            )}
          </Field>

          <div className="flex flex-wrap items-center gap-3 sm:col-span-3">
            <Button type="submit" size="lg" disabled={busy || !pwReady}>
              {busy ? (
                <>
                  <Loader2 className="anim-spin h-4 w-4" /> Updating…
                </>
              ) : (
                <>
                  <Check className="h-4 w-4" /> Update password
                </>
              )}
            </Button>
            {pwSaved && <Badge tone="positive">Password updated</Badge>}
          </div>
          {pwError && (
            <div className="sm:col-span-3">
              <Notice icon={<ShieldCheck className="h-4 w-4" />}>{pwError}</Notice>
            </div>
          )}
        </form>
      </Card>

      {/* delete account */}
      <Card className="border-rose-200 p-6 dark:border-rose-500/20">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300">
            <Trash2 className="h-5 w-5" />
          </span>
          <div>
            <h2 className="font-display text-lg font-extrabold">Delete account</h2>
            <p className="mt-0.5 text-xs leading-relaxed text-quiet">
              This permanently removes your PataKaribu account, wishlist and posts. It cannot be undone,
              so please be sure. Orders you already placed stay as historical records.
            </p>
          </div>
        </div>

        {!openDelete ? (
          <div className="mt-5">
            <Button
              size="lg"
              onClick={() => {
                setOpenDelete(true);
                setDeleteError(null);
              }}
              className="bg-rose-600 text-white hover:bg-rose-700"
            >
              <Trash2 className="h-4 w-4" /> Delete my account
            </Button>
          </div>
        ) : (
          <div className="mt-5 space-y-4 rounded-(--radius-md) border border-rose-200 bg-rose-50/60 p-4 dark:border-rose-500/20 dark:bg-rose-500/10">
            <p className="text-sm font-semibold text-rose-800 dark:text-rose-200">
              This is permanent. Type your name or DELETE to confirm.
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={`Type "${user.name}" or DELETE`}>
                <input
                  value={typing}
                  onChange={(e) => setTyping(e.target.value)}
                  className={inputCls}
                  placeholder={user.name}
                  autoComplete="off"
                />
              </Field>
              <div className="flex items-end gap-2">
                <Button
                  size="lg"
                  onClick={deleteAccount}
                  disabled={deleteBusy || !confirmed || deleted}
                  className="w-full bg-rose-600 text-white hover:bg-rose-700"
                >
                  {deleteBusy ? (
                    <>
                      <Loader2 className="anim-spin h-4 w-4" /> Deleting…
                    </>
                  ) : (
                    <>
                      <Trash2 className="h-4 w-4" /> Yes, delete my account
                    </>
                  )}
                </Button>
                <Button size="lg" variant="outline" onClick={() => setOpenDelete(false)} disabled={deleteBusy}>
                  Cancel
                </Button>
              </div>
            </div>
            {deleteError && <Notice icon={<ShieldCheck className="h-4 w-4" />}>{deleteError}</Notice>}
          </div>
        )}
      </Card>
    </div>
  );
}

/* ---------------- My posts (customer marketplace listings) ---------------- */


