"use client";

import { Toast } from "@/components/ui";
import { useWishlist } from "./WishlistContext";

/* Renders saved/removed feedback from the wishlist, globally. */
export function WishlistToast() {
  const { toast } = useWishlist();
  if (!toast) return null;
  return <Toast>{toast}</Toast>;
}
