"use client";

import { Heart, ShoppingCart, Phone, MessageCircle, Eye, Store } from "lucide-react";
import { useCart } from "@/components/cart/CartContext";
import { useWishlist, type WishItem } from "./WishlistContext";
import { SaveButton } from "./SaveButton";
import { Badge, Button, PageHead } from "@/components/ui";
import { Img } from "@/components/Img";
import { ksh } from "@/lib/utils";

export function ShareClient({ items }: { items: WishItem[] }) {
  const { add } = useWishlist();
  const { add: addCart, setOpen } = useCart();

  const item = items[0] ?? null;
  if (!item) return null;

  const save = () =>
    add({
      kind: item.kind,
      id: item.id,
      title: item.title,
      image: item.image,
      price: item.price,
      subtitle: item.subtitle,
      storeSlug: item.storeSlug,
      storeName: item.storeName,
      storeId: item.storeId,
      minOrder: item.minOrder,
      dealId: item.dealId,
      productId: item.productId,
      sellerName: item.sellerName,
      sellerPhone: item.sellerPhone,
      landlordName: item.landlordName,
      landlordPhone: item.landlordPhone,
    });

  const addToCart = () => {
    addCart({
      productId: item.productId ?? item.id,
      dealId: item.dealId,
      name: item.title,
      image: item.image,
      price: item.price,
      storeId: item.storeId ?? 0,
      storeSlug: item.storeSlug ?? "",
      storeName: item.storeName ?? "Store",
      minOrder: item.minOrder,
    });
    setOpen(true);
  };

  const isBuyable = item.kind === "product" || item.kind === "deal";

  return (
    <div className="mx-auto max-w-6xl px-4">
      <PageHead
        className="mt-8"
        eyebrow="Shared with you"
        title="Someone saved this for you"
        sub="A friend shared one item they saved on KijijiMall. Save it to your own wishlist, or add it straight to your cart."
        action={
          <div className="flex flex-wrap gap-2">
            <Button onClick={save} size="sm" variant="outline">
              <Heart className="h-3.5 w-3.5" /> Save to my wishlist
            </Button>
            {isBuyable && (
              <Button onClick={addToCart} size="sm">
                <ShoppingCart className="h-3.5 w-3.5" /> Add to cart
              </Button>
            )}
          </div>
        }
      />

      <div className="mx-auto mt-8 max-w-sm pb-10">
        <article className="card group flex flex-col overflow-hidden">
          <div className="relative">
            <Img src={item.image} alt={item.title} className="h-52" zoom />
            <div className="absolute right-2 top-2">
              <SaveButton
                overlay
                draft={{
                  kind: item.kind,
                  id: item.id,
                  title: item.title,
                  image: item.image,
                  price: item.price,
                  subtitle: item.subtitle,
                  storeSlug: item.storeSlug,
                  storeName: item.storeName,
                  storeId: item.storeId,
                  minOrder: item.minOrder,
                  dealId: item.dealId,
                  productId: item.productId,
                  sellerName: item.sellerName,
                  sellerPhone: item.sellerPhone,
                  landlordName: item.landlordName,
                  landlordPhone: item.landlordPhone,
                }}
              />
            </div>
            {item.kind === "deal" && (
              <div className="absolute left-2 top-2">
                <Badge tone="accent">Deal</Badge>
              </div>
            )}
          </div>

          <div className="flex flex-1 flex-col p-5">
            <p className="text-base font-extrabold">{item.title}</p>
            {item.subtitle && (
              <p className="mt-1 flex items-center gap-1.5 text-xs text-quiet">
                <Store className="h-3.5 w-3.5 shrink-0" /> {item.subtitle}
              </p>
            )}
            <p className="price mt-3 text-xl font-extrabold">
              {ksh(item.price)}
              {item.kind === "house" && <span className="text-xs font-bold text-quiet">/mo</span>}
            </p>

            <div className="mt-auto flex flex-wrap items-center gap-2 pt-5">
              {isBuyable && (
                <button
                  onClick={addToCart}
                  className="tap flex flex-1 items-center justify-center gap-1.5 rounded-full py-2.5 text-xs font-extrabold text-white transition hover:brightness-110"
                  style={{ background: "var(--km-primary)" }}
                >
                  <ShoppingCart className="h-3.5 w-3.5" /> Add to cart
                </button>
              )}
              {item.kind === "listing" && item.sellerPhone && (
                <>
                  <a
                    href={`tel:${item.sellerPhone}`}
                    className="tap flex flex-1 items-center justify-center gap-1.5 rounded-full py-2.5 text-xs font-extrabold text-white transition hover:brightness-110"
                    style={{ background: "var(--km-primary)" }}
                  >
                    <Phone className="h-3.5 w-3.5" /> Call seller
                  </a>
                  <a
                    href={`https://wa.me/${item.sellerPhone.replace(/^0/, "254")}?text=${encodeURIComponent(
                      `Hi, is the ${item.title} still available?`
                    )}`}
                    target="_blank"
                    rel="noreferrer"
                    className="tap flex flex-1 items-center justify-center gap-1.5 rounded-full border border-edge py-2.5 text-xs font-extrabold transition hover:border-(--km-primary)/40"
                  >
                    <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
                  </a>
                </>
              )}
              {item.kind === "house" && (
                <Button href={`/housing/${item.id}`} full size="sm" className="flex-1">
                  <Eye className="h-3.5 w-3.5" /> Request viewing
                </Button>
              )}
              {item.kind === "product" && item.storeSlug && (
                <a
                  href={`/store/${item.storeSlug}`}
                  className="tap flex-1 items-center justify-center gap-1.5 rounded-full border border-edge py-2.5 text-center text-xs font-extrabold transition hover:border-(--km-primary)/40"
                >
                  View shop
                </a>
              )}
            </div>
          </div>
        </article>
        <p className="mt-4 text-center text-[11px] text-faint">
          Prices were captured when this item was shared and may have changed since.
        </p>
      </div>
    </div>
  );
}
