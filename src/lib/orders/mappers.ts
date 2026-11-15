import type { orders, stores } from "@/db/schema";

type OrderHistoryRow = {
  id: typeof orders.$inferSelect.id;
  orderNo: typeof orders.$inferSelect.orderNo;
  total: typeof orders.$inferSelect.total;
  status: typeof orders.$inferSelect.status;
  createdAt: typeof orders.$inferSelect.createdAt;
  storeName: typeof stores.$inferSelect.name;
};

export interface OrderHistoryItem {
  id: number;
  orderNo: string;
  total: number;
  status: string;
  storeName: string;
  createdAt: string;
}

export function toOrderHistoryItem(row: OrderHistoryRow): OrderHistoryItem {
  return {
    id: row.id,
    orderNo: row.orderNo,
    total: row.total,
    status: row.status,
    storeName: row.storeName,
    createdAt: row.createdAt.toISOString(),
  };
}

export function toOrderHistoryItems(rows: OrderHistoryRow[]): OrderHistoryItem[] {
  return rows.map(toOrderHistoryItem);
}
