"use client";

import { Minus, Plus, ShoppingBag, Trash2, ArrowRight, X, Heart } from "lucide-react";
import Link from "next/link";
import { useCart } from "./CartContext";
import { useWishlist } from "@/components/wishlist/WishlistContext";
import { ksh } from "@/lib/utils";
import { Img } from "@/components/Img";
import { Button, Toast } from "@/components/ui";

export function CartDrawer() {
  const { open, setOpen, lines, subtotal, remove, setQty, firstLine, checkoutNow, toast, swap, resolveSwap } =
    useCart();
  const { toggle, has } = useWishlist();

  return (
    <>
      {swap && (
        <div className="fixed inset-0 z-[70] flex items-end justify-center bg-ink/55 p-4 backdrop-blur-sm md:items-center">
          <div className="anim-pop w-full max-w-sm rounded-(--radius-lg) bg-surface p-6 shadow-2xl">
            <p className="font-display text-base font-bold">Your cart is from {swap.existingStore}</p>
            <p className="mt-2 text-sm text-quiet">
              You can only shop one store per basket. Start a fresh cart for{" "}
              <strong className="text-body">{swap.line.storeName}</strong>?
            </p>
            <div className="mt-5 flex gap-2.5">
              <Button onClick={() => resolveSwap(false)} variant="outline" full>
                Keep current
              </Button>
              <Button onClick={() => resolveSwap(true)} variant="ink" full>
                New cart
              </Button>
            </div>
          </div>
        </div>
      )}

      {open && (
        <div className="fixed inset-0 z-[60]">
          <button
            aria-label="Close cart"
            className="absolute inset-0 bg-ink/55 backdrop-blur-[2px]"
            onClick={() => setOpen(false)}
          />
          <aside className="anim-slide-in-right absolute inset-y-0 right-0 flex w-full max-w-md flex-col bg-surface shadow-2xl">
            <header className="flex items-center justify-between border-b border-edge px-5 py-4">
              <div>
                <h2 className="font-display text-lg font-bold">Your basket</h2>
                {firstLine && (
                  <p className="mt-0.5 text-xs text-quiet">
                    Shopping at <strong className="text-body/80">{firstLine.storeName}</strong>
                  </p>
                )}
              </div>
              <button
                onClick={() => setOpen(false)}
                className="tap flex h-9 w-9 items-center justify-center rounded-full bg-mist text-body/60 transition hover:text-body"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </header>

            {lines.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-3 px-8 text-center">
                <span className="flex h-16 w-16 items-center justify-center rounded-full tint">
                  <ShoppingBag className="h-7 w-7" />
                </span>
                <p className="font-display text-base font-bold">Basket is empty</p>
                <p className="text-sm text-quiet">
                  Fill it up from a store near you. Delivery takes about 30 minutes.
                </p>
                <Button href="/#stores" onClick={() => setOpen(false)} variant="ink" size="lg" className="mt-2">
                  Browse stores
                </Button>
              </div>
            ) : (
              <>
                <ul className="flex-1 divide-y divide-edge overflow-y-auto px-5">
                  {lines.map((l) => (
                    <li key={l.key} className="flex gap-3.5 py-4">
                      <Img src={l.image} alt={l.name} className="h-16 w-16 shrink-0 rounded-(--radius-sm)" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold">{l.name}</p>
                        {l.options && <p className="truncate text-xs text-quiet">{l.options}</p>}
                        <p className="price mt-1 text-sm font-bold">
                          {ksh(l.price)}
                        </p>
                      </div>
                      <div className="flex flex-col items-end justify-between">
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() =>
                              toggle({
                                kind: l.dealId ? "deal" : "product",
                                id: l.dealId ?? l.productId,
                                dealId: l.dealId,
                                productId: l.productId,
                                title: l.name,
                                image: l.image,
                                price: l.price,
                                subtitle: l.storeName,
                                storeId: l.storeId,
                                storeSlug: l.storeSlug,
                                storeName: l.storeName,
                                minOrder: l.minOrder,
                              })
                            }
                            aria-label={
                              has(l.dealId ? "deal" : "product", l.dealId ?? l.productId)
                                ? `Remove ${l.name} from wishlist`
                                : `Move ${l.name} to wishlist`
                            }
                            title="Move to wishlist"
                            className="tap text-quiet transition hover:text-(--km-accent)"
                            style={
                              has(l.dealId ? "deal" : "product", l.dealId ?? l.productId)
                                ? { color: "var(--km-accent)" }
                                : undefined
                            }
                          >
                            <Heart
                              className="h-4 w-4"
                              fill={has(l.dealId ? "deal" : "product", l.dealId ?? l.productId) ? "currentColor" : "none"}
                            />
                          </button>
                          <button
                            onClick={() => remove(l.key)}
                            aria-label={`Remove ${l.name}`}
                            className="tap text-quiet transition hover:text-danger"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                        <div className="flex items-center gap-1 rounded-full bg-mist p-1">
                          <button
                            onClick={() => setQty(l.key, l.qty - 1)}
                            className="tap flex h-6 w-6 items-center justify-center rounded-full bg-surface shadow-xs"
                            aria-label="Decrease"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="price w-5 text-center text-sm font-bold">{l.qty}</span>
                          <button
                            onClick={() => setQty(l.key, l.qty + 1)}
                            className="tap flex h-6 w-6 items-center justify-center rounded-full bg-surface shadow-xs"
                            aria-label="Increase"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
                <footer className="border-t border-edge bg-mist/40 px-5 py-4">
                  {firstLine && (firstLine.minOrder ?? 0) > subtotal && (
                    <p className="mb-2.5 text-xs font-semibold text-accent">
                      Minimum order is {ksh(firstLine.minOrder ?? 0)}. Add{" "}
                      {ksh((firstLine.minOrder ?? 0) - subtotal)} more.
                    </p>
                  )}
                  <div className="flex items-baseline justify-between">
                    <span className="text-sm text-quiet">Subtotal</span>
                    <span className="price font-display text-xl font-extrabold">{ksh(subtotal)}</span>
                  </div>
                  <Button onClick={checkoutNow} size="lg" full className="mt-3.5">
                    Go to checkout <ArrowRight className="h-4 w-4" />
                  </Button>
                </footer>
              </>
            )}
          </aside>
        </div>
      )}

      {toast && <Toast>{toast}</Toast>}
    </>
  );
}
