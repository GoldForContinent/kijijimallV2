import "server-only";
import { cookies } from "next/headers";

export type AdminViewMode = "admin" | "customer" | "rider";

export const ADMIN_VIEW_COOKIE = "km_view";

/** The UI mode an admin has chosen. Only meaningful when the session user is an admin. */
export async function getAdminViewMode(): Promise<AdminViewMode> {
  const store = await cookies();
  const v = store.get(ADMIN_VIEW_COOKIE)?.value;
  if (v === "customer" || v === "rider") return v;
  return "admin";
}
