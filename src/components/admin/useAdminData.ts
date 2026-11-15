"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

export function useAdminData<T = unknown>(page: number, dateFrom: string, dateTo: string) {
  const [data, setData] = useState<T | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const router = useRouter();

  const load = useCallback(async () => {
    const url = new URL(`/api/admin?t=${Date.now()}`, window.location.origin);
    url.searchParams.set("page", String(page));
    if (dateFrom) url.searchParams.set("dateFrom", dateFrom);
    if (dateTo) url.searchParams.set("dateTo", dateTo);
    const res = await fetch(url.toString(), { cache: "no-store" });
    return res.json();
  }, [page, dateFrom, dateTo]);

  useEffect(() => {
    let cancelled = false;
    load().then((json) => {
      if (cancelled) return;
      if (!json.ok) {
        setErr(json.error ?? "Could not load admin data");
        return;
      }
      setData(json.data);
      setErr(null);
    });
    return () => {
      cancelled = true;
    };
  }, [load]);

  const refresh = async () => {
    setRefreshing(true);
    const json = await load();
    if (!json.ok) {
      setErr(json.error ?? "Could not load admin data");
    } else {
      setData(json.data);
      setErr(null);
    }
    setRefreshing(false);
  };

  const act = async (action: string, payload: Record<string, unknown> = {}, refreshAll = true) => {
    const res = await fetch("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, ...payload }),
    });
    const json = await res.json();
    if (!json.ok) {
      setErr(json.error ?? "Action failed");
      setTimeout(() => setErr(null), 3500);
      return false;
    }
    if (refreshAll) {
      const dataRes = await load();
      if (!dataRes.ok) {
        setErr(dataRes.error ?? "Could not load admin data");
        return false;
      }
      setData(dataRes.data);
      setErr(null);
    }
    if (action === "saveSettings") router.refresh();
    return true;
  };

  return { data, setData, err, setErr, refreshing, load, refresh, act };
}
