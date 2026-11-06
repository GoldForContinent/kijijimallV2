export function cn(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(" ");
}

export function ksh(n: number): string {
  return "KSh " + n.toLocaleString("en-KE");
}

export function stars(rating100: number): string {
  return (rating100 / 10).toFixed(1);
}

export function slugify(s: string): string {
  return s
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export function timeAgo(iso: string | Date): string {
  const then = new Date(iso).getTime();
  const diff = Math.max(0, Date.now() - then);
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

export function hoursLeft(iso: string | Date): string {
  const diff = new Date(iso).getTime() - Date.now();
  if (diff <= 0) return "0h";
  const hrs = Math.floor(diff / 3600000);
  const mins = Math.floor((diff % 3600000) / 60000);
  if (hrs >= 24) return `${Math.floor(hrs / 24)}d ${hrs % 24}h`;
  return hrs > 0 ? `${hrs}h ${mins}m` : `${mins}m`;
}

export type FlowType = "shop" | "menu" | "reorder" | "listing" | "housing" | "pharmacy";

export const FLOW_STEPS: Record<FlowType, string[]> = {
  shop: ["placed", "accepted", "ready", "on_the_way", "delivered"],
  menu: ["placed", "accepted", "preparing", "ready", "on_the_way", "delivered"],
  reorder: ["placed", "accepted", "ready", "on_the_way", "delivered"],
  pharmacy: ["placed", "accepted", "preparing", "ready", "on_the_way", "delivered"],
  listing: [],
  housing: [],
};

export const STATUS_META: Record<
  string,
  { label: string; sw: string; tone: string }
> = {
  placed: {
    label: "Order placed",
    sw: "Imesimamishwa",
    tone: "bg-sky-100 text-sky-800 dark:bg-sky-500/15 dark:text-sky-300",
  },
  accepted: {
    label: "Accepted",
    sw: "Imekubaliwa",
    tone: "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300",
  },
  preparing: {
    label: "Preparing",
    sw: "Inaandaliwa",
    tone: "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300",
  },
  ready: {
    label: "Ready for pickup",
    sw: "Iko tayari",
    tone: "bg-violet-100 text-violet-800 dark:bg-violet-500/15 dark:text-violet-300",
  },
  on_the_way: {
    label: "Rider on the way",
    sw: "Njiani",
    tone: "bg-orange-100 text-orange-800 dark:bg-orange-500/15 dark:text-orange-300",
  },
  delivered: {
    label: "Delivered",
    sw: "Imefikishwa",
    tone: "bg-emerald-600 text-white dark:bg-emerald-500/25 dark:text-emerald-200",
  },
  cancelled: {
    label: "Cancelled",
    sw: "Imekufungwa",
    tone: "bg-rose-100 text-rose-800 dark:bg-rose-500/15 dark:text-rose-300",
  },
  rejected: {
    label: "Rejected",
    sw: "Imekataliwa",
    tone: "bg-rose-100 text-rose-800 dark:bg-rose-500/15 dark:text-rose-300",
  },
};

export function statusIndex(flow: FlowType, status: string): number {
  const steps = FLOW_STEPS[flow] ?? FLOW_STEPS.shop;
  // 'preparing' is a sub-state between accepted and ready
  if (status === "preparing" && flow === "menu") {
    return steps.indexOf("preparing");
  }
  let idx = steps.indexOf(status);
  if (idx === -1 && status === "preparing") idx = steps.indexOf("accepted") + 1;
  return idx;
}

export function isTerminal(status: string): boolean {
  return ["delivered", "cancelled", "rejected"].includes(status);
}

export function discountPct(original: number, deal: number): number {
  if (original <= 0) return 0;
  return Math.round(((original - deal) / original) * 100);
}
