"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

/* ==========================================================================
   Wishlist (saved items)
   --------------------------------------------------------------------------
   One unified list that can hold anything the site sells or shows:
     - "product"  a store product  → action: Add to cart
     - "deal"     a live deal      → action: Add to cart
     - "listing"  a marketplace ad → action: Contact seller
     - "house"    a rental         → action: Request viewing
   Stored on device (localStorage) so guests get it instantly, and — when a
   user is signed in — pushed to /api/wishlist so it follows them across
   phones. The list is a shopping aid, never a source of truth for price.
   ========================================================================== */

export type WishKind = "product" | "deal" | "listing" | "house";

export interface WishItem {
  /** stable key: `${kind}:${id}` */
  key: string;
  kind: WishKind;
  id: number;
  title: string;
  image?: string;
  price: number;
  /** short context line, e.g. store name / "Marketplace" / "4 bed in Rafiki" */
  subtitle?: string;
  savedAt: number;
  /* action payloads — only the fields relevant to the kind are set */
  storeSlug?: string;
  storeName?: string;
  storeId?: number;
  minOrder?: number;
  dealId?: number;
  /** for deals: the underlying product id (id is the deal id) */
  productId?: number;
  /** listings */
  sellerName?: string;
  sellerPhone?: string;
  /** housing */
  landlordName?: string;
  landlordPhone?: string;
}

export type WishDraft = Omit<WishItem, "key" | "savedAt">;

/** live availability / price of a saved item, resolved against the DB */
export interface WishStatus {
  available: boolean;
  /** current price, if it changed from the saved snapshot */
  price?: number;
  /** why it is unavailable (sold, removed, deal ended…) */
  reason?: string;
  /** deal ends timestamp, if the deal is live */
  endsAt?: string;
}

interface WishCtx {
  items: WishItem[];
  count: number;
  has: (kind: WishKind, id: number) => boolean;
  toggle: (draft: WishDraft) => void;
  add: (draft: WishDraft) => void;
  remove: (key: string) => void;
  removeMany: (keys: string[]) => void;
  clear: () => void;
  statuses: Record<string, WishStatus>;
  toast: string | null;
  showToast: (m: string) => void;
}

const Ctx = createContext<WishCtx | null>(null);
const STORE_KEY = "km_wishlist";

const keyOf = (kind: WishKind, id: number) => `${kind}:${id}`;

export function WishlistProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<WishItem[]>(() => {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      /* ignore corrupt storage */
    }
    return [];
  });
  const [toast, setToast] = useState<string | null>(null);
  const loaded = useRef(false);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  /* hydrate from device + pull the server copy once */
  useEffect(() => {
    loaded.current = true;

    let cancelled = false;
    fetch("/api/wishlist", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (cancelled || !json?.ok || !Array.isArray(json.data) || json.data.length === 0) return;
        setItems((prev) => {
          // merge: server copy wins for duplicates, device-only items kept
          const map = new Map<string, WishItem>();
          for (const it of prev) map.set(it.key, it);
          for (const it of json.data as WishItem[]) map.set(it.key, it);
          return Array.from(map.values()).sort((a, b) => b.savedAt - a.savedAt);
        });
      })
      .catch(() => undefined);

    return () => {
      cancelled = true;
    };
  }, []);

  /* persist to device, then mirror to the server (best-effort) */
  useEffect(() => {
    if (!loaded.current) return;
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(items));
    } catch {
      /* ignore quota */
    }
    const t = setTimeout(() => {
      fetch("/api/wishlist", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items }),
      }).catch(() => undefined);
    }, 600);
    return () => clearTimeout(t);
  }, [items]);

  const showToast = useCallback((m: string) => {
    setToast(m);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2200);
  }, []);

  const add = useCallback(
    (draft: WishDraft) => {
      const key = keyOf(draft.kind, draft.id);
      setItems((prev) => {
        if (prev.some((p) => p.key === key)) return prev;
        return [{ ...draft, key, savedAt: Date.now() }, ...prev];
      });
    },
    []
  );

  const remove = useCallback((key: string) => {
    setItems((prev) => prev.filter((p) => p.key !== key));
  }, []);

  const removeMany = useCallback((keys: string[]) => {
    if (keys.length === 0) return;
    const set = new Set(keys);
    setItems((prev) => prev.filter((p) => !set.has(p.key)));
  }, []);

  const toggle = useCallback(
    (draft: WishDraft) => {
      const key = keyOf(draft.kind, draft.id);
      setItems((prev) => {
        if (prev.some((p) => p.key === key)) {
          showToast(`Removed ${draft.title} from wishlist`);
          return prev.filter((p) => p.key !== key);
        }
        showToast(`Saved ${draft.title} to wishlist`);
        return [{ ...draft, key, savedAt: Date.now() }, ...prev];
      });
    },
    [showToast]
  );

  const clear = useCallback(() => setItems([]), []);

  /* live availability + price, refreshed whenever the list changes */
  const [statuses, setStatuses] = useState<Record<string, WishStatus>>({});

  useEffect(() => {
    if (items.length === 0) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      fetch("/api/wishlist/status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: items.map((i) => ({ kind: i.kind, id: i.id, price: i.price })) }),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((json) => {
          if (cancelled || !json?.ok || !json.data) return;
          const next: Record<string, WishStatus> = {};
          for (const row of json.data as { kind: WishKind; id: number; available: boolean; price?: number; reason?: string; endsAt?: string }[]) {
            next[`${row.kind}:${row.id}`] = {
              available: row.available,
              price: row.price,
              reason: row.reason,
              endsAt: row.endsAt,
            };
          }
          setStatuses(next);
        })
        .catch(() => undefined);
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [items]);

  const has = useCallback(
    (kind: WishKind, id: number) => items.some((p) => p.key === keyOf(kind, id)),
    [items]
  );

  const count = items.length;

  const value: WishCtx = useMemo(
    () => ({
      items,
      count,
      has,
      toggle,
      add,
      remove,
      removeMany,
      clear,
      statuses,
      toast,
      showToast,
    }),
    [items, count, has, toggle, add, remove, removeMany, clear, statuses, toast, showToast]
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useWishlist(): WishCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useWishlist must be used inside WishlistProvider");
  return ctx;
}
