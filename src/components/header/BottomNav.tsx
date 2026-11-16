"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ClipboardList, Flame, Home, ShoppingCart, User2 } from "lucide-react";
import { useCart } from "../cart/CartContext";
import { cn } from "@/lib/utils";

export function BottomNav({ user }: { user: { id: number; name: string; role: string } | null; adminView?: "admin" | "customer" | "rider" }) {
  const { count, setOpen } = useCart();
  const [mounted, setMounted] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { setMounted(true); }, []);
  const pathname = usePathname();
  const router = useRouter();

  const items = [
    { label: "Home", href: "/", icon: <Home className="h-5 w-5" />, active: pathname === "/" },
    { label: "Deals", href: "/#deals", icon: <Flame className="h-5 w-5" />, active: false },
    { label: "Cart", cart: true, icon: <ShoppingCart className="h-5 w-5" />, active: false },
    {
      label: "Orders",
      href: "/orders",
      icon: <ClipboardList className="h-5 w-5" />,
      active: pathname.startsWith("/order"),
    },
    { label: "Account", href: user ? "/account" : "/login", icon: <User2 className="h-5 w-5" />, active: false },
  ];

  return (
    <nav className="fixed inset-x-0 bottom-0 z-50 border-t border-edge bg-surface2/95 backdrop-blur-xl md:hidden">
      <div className="mx-auto flex max-w-md items-stretch justify-around px-2 pt-1.5 pb-[max(env(safe-area-inset-bottom),0.375rem)]">
        {items.map((it) =>
          "cart" in it && it.cart ? (
            <button
              key={it.label}
              onClick={() => setOpen(true)}
              className="tap relative flex flex-1 flex-col items-center gap-0.5 py-2 text-xs font-semibold text-body/60"
              aria-label={`Open cart, ${mounted ? count : 0} items`}
            >
              <span className="relative">
                <ShoppingCart className="h-5 w-5" style={{ color: "var(--km-accent)" }} />
                {mounted && count > 0 && (
                  <span
                    className="absolute -right-2 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full px-0.5 text-[9px] font-extrabold text-white"
                    style={{ background: "var(--km-accent)" }}
                  >
                    {count}
                  </span>
                )}
              </span>
              {it.label}
            </button>
          ) : (
            <button
              key={it.label}
              onClick={() => router.push(it.href!)}
              className={cn(
                "tap flex flex-1 flex-col items-center gap-0.5 py-2 text-xs font-semibold transition",
                it.active ? "text-body" : "text-body/55"
              )}
            >
              <span style={it.active ? { color: "var(--km-accent)" } : undefined}>{it.icon}</span>
              {it.label}
            </button>
          )
        )}
      </div>
    </nav>
  );
}

