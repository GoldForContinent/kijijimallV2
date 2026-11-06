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
import { useRouter } from "next/navigation";

export interface CartLine {
  key: string;
  productId: number;
  dealId?: number;
  name: string;
  image?: string;
  price: number; // unit price at add time — server re-verifies on checkout
  qty: number;
  options?: string;
  storeId: number;
  storeSlug: string;
  storeName: string;
  minOrder?: number;
}

interface SwapState {
  line: CartLine;
  existingStore: string;
}

interface CartCtx {
  lines: CartLine[];
  count: number;
  subtotal: number;
  firstLine: CartLine | null;
  add: (line: Omit<CartLine, "key" | "qty">, qty?: number) => void;
  remove: (key: string) => void;
  setQty: (key: string, qty: number) => void;
  clear: () => void;
  open: boolean;
  setOpen: (v: boolean) => void;
  toast: string | null;
  showToast: (m: string) => void;
  swap: SwapState | null;
  resolveSwap: (replace: boolean) => void;
  loadOrderAgain: (items: Omit<CartLine, "key" | "qty">[] & { qty?: number }[]) => void;
  checkoutNow: () => void;
}

const Ctx = createContext<CartCtx | null>(null);

function makeKey(l: { productId: number; dealId?: number; options?: string }): string {
  return `${l.productId}|${l.dealId ?? 0}|${l.options ?? ""}`;
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>(() => {
    try {
      const raw = localStorage.getItem("km_cart");
      if (raw) return JSON.parse(raw);
    } catch {
      /* ignore */
    }
    return [];
  });
  const [open, setOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [swap, setSwap] = useState<SwapState | null>(null);
  const loaded = useRef(false);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const router = useRouter();

  useEffect(() => {
    loaded.current = true;
  }, []);

  useEffect(() => {
    if (!loaded.current) return;
    try {
      localStorage.setItem("km_cart", JSON.stringify(lines));
    } catch {
      /* ignore */
    }
  }, [lines]);

  const showToast = useCallback((m: string) => {
    setToast(m);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2400);
  }, []);

  const pushLine = useCallback(
    (l: Omit<CartLine, "key" | "qty">, qty: number, opts?: { open?: boolean; silent?: boolean }) => {
      const key = makeKey(l);
      setLines((prev) => {
        const existing = prev.find((p) => p.key === key);
        if (existing) {
          return prev.map((p) => (p.key === key ? { ...p, qty: p.qty + qty } : p));
        }
        return [...prev, { ...l, key, qty }];
      });
      if (opts?.open) setOpen(true);
      if (!opts?.silent) showToast(`Added ${l.name} to cart`);
    },
    [showToast]
  );

  const add = useCallback(
    (l: Omit<CartLine, "key" | "qty">, qty = 1) => {
      const storeName = lines[0]?.storeName;
      if (storeName && storeName !== l.storeName) {
        setSwap({ line: { ...l, key: makeKey(l), qty }, existingStore: storeName });
        return;
      }
      pushLine(l, qty);
    },
    [lines, pushLine]
  );

  const resolveSwap = useCallback(
    (replace: boolean) => {
      if (!swap) return;
      if (replace) {
        setLines([swap.line]);
        showToast(`Cart switched to ${swap.line.storeName}`);
      }
      setSwap(null);
    },
    [swap, showToast]
  );

  const remove = useCallback((key: string) => {
    setLines((prev) => prev.filter((p) => p.key !== key));
  }, []);

  const setQty = useCallback((key: string, qty: number) => {
    setLines((prev) =>
      qty <= 0
        ? prev.filter((p) => p.key !== key)
        : prev.map((p) => (p.key === key ? { ...p, qty: Math.min(99, qty) } : p))
    );
  }, []);

  const clear = useCallback(() => setLines([]), []);

  const loadOrderAgain = useCallback(
    (items: Omit<CartLine, "key" | "qty">[]) => {
      setLines(
        items.map((it) => ({
          ...it,
          key: makeKey(it) + "|ra",
          qty: 1,
        }))
      );
      setOpen(true);
      showToast("Added your last order to the cart");
    },
    [showToast]
  );

  const count = useMemo(() => lines.reduce((a, l) => a + l.qty, 0), [lines]);
  const subtotal = useMemo(
    () => lines.reduce((a, l) => a + l.qty * l.price, 0),
    [lines]
  );

  const checkoutNow = useCallback(() => {
    setOpen(false);
    router.push("/checkout");
  }, [router]);

  const value: CartCtx = {
    lines,
    count,
    subtotal,
    firstLine: lines[0] ?? null,
    add,
    remove,
    setQty,
    clear,
    open,
    setOpen,
    toast,
    showToast,
    swap,
    resolveSwap,
    loadOrderAgain,
    checkoutNow,
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCart(): CartCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useCart must be used inside CartProvider");
  return ctx;
}
