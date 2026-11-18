"use client";

import { usePathname, useRouter } from "next/navigation";
import { ClipboardList, Home, ShoppingBag, User2, Wrench } from "lucide-react";
import { cn } from "@/lib/utils";

export function BottomNav({ user }: { user: { id: number; name: string; role: string } | null; adminView?: "admin" | "customer" | "rider" }) {
  const pathname = usePathname();
  const router = useRouter();

  const items = [
    { label: "Home", href: "/", icon: <Home className="h-5 w-5" />, active: pathname === "/" },
    { label: "Services", href: "/services", icon: <Wrench className="h-5 w-5" />, active: pathname.startsWith("/services") },
    {
      label: "Marketplace",
      href: "/marketplace",
      icon: <ShoppingBag className="h-5 w-5" />,
      active: pathname.startsWith("/marketplace"),
    },
    {
      label: "Orders",
      href: "/orders",
      icon: <ClipboardList className="h-5 w-5" />,
      active: pathname.startsWith("/order"),
    },
    { label: "Account", href: user ? "/account" : "/login", icon: <User2 className="h-5 w-5" />, active: pathname.startsWith("/account") },
  ];

  return (
    <nav className="fixed inset-x-0 bottom-0 z-50 border-t border-edge bg-surface2/95 backdrop-blur-xl md:hidden">
      <div className="mx-auto flex max-w-md items-stretch justify-around px-2 pt-1.5 pb-[max(env(safe-area-inset-bottom),0.375rem)]">
        {items.map((it) => (
          <button
            key={it.label}
            onClick={() => router.push(it.href)}
            className={cn(
              "tap flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-semibold transition",
              it.active ? "text-body" : "text-body/55"
            )}
          >
            <span style={it.active ? { color: "var(--km-accent)" } : undefined}>{it.icon}</span>
            {it.label}
          </button>
        ))}
      </div>
    </nav>
  );
}
