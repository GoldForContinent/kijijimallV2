import { WishlistPage } from "@/components/wishlist/WishlistPage";
import { privatePageMetadata } from "@/lib/seo";

export const metadata = privatePageMetadata("My wishlist");

export default function Page() {
  return <WishlistPage />;
}
