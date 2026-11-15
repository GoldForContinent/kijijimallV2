import { feePerUnit } from "@/lib/pricing";
import type { stores } from "@/db/schema";

export function vendorFeeFor(store: typeof stores.$inferSelect, price: number): number {
  return feePerUnit(store, price);
}
