import type { Metadata } from "next";
import { WishlistPage } from "@/components/wishlist/WishlistPage";

export const metadata: Metadata = {
  title: "My wishlist",
  description: "Everything you've saved across PataKaribu, including products, deals, listings and houses.",
};

export default function Page() {
  return <WishlistPage />;
}
