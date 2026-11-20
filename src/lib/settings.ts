import { db } from "@/db";
import { settings } from "@/db/schema";

export interface NavItem {
  label: string;
  href: string;
}

export interface DeliveryBand {
  label: string;
  fee: number;
}

export interface SiteSettings {
  siteName: string;
  tagline: string;
  whatsapp: string;
  primary: string;
  accent: string;
  radius: string;
  commission: number;
  mpesaTill: string;
  payOnDeliveryEnabled: boolean;
  footerNote: string;
  nav: NavItem[];
  deliveryBands: DeliveryBand[];
}

export const DEFAULT_SETTINGS: SiteSettings = {
  siteName: "PataKaribu",
  tagline: "Your mtaani, one app.",
  whatsapp: "254700000000",
  primary: "#0B7A55",
  accent: "#E8611C",
  radius: "1.25rem",
  commission: 10,
  mpesaTill: "848484",
  payOnDeliveryEnabled: false,
  footerNote:
    "PataKaribu is not a party to marketplace transactions. Always meet in a public place and inspect before you pay.",
  nav: [
    { label: "Home", href: "/" },
    { label: "Stores", href: "/stores" },
    { label: "Services", href: "/services" },
    { label: "Deals", href: "/deals" },
    { label: "Marketplace", href: "/marketplace" },
    { label: "Houses", href: "/housing" },
    { label: "Orders", href: "/orders" },
  ],
  deliveryBands: [
    { label: "Rafiki centre (< 1km)", fee: 60 },
    { label: "Mid zone (1–3km)", fee: 100 },
    { label: "Far zone (3km+)", fee: 150 },
  ],
};

let cache: { at: number; value: SiteSettings } | null = null;
const CACHE_MS = 60_000;

export async function getSettings(): Promise<SiteSettings> {
  // hot path: layout + generateMetadata call this on every request.
  // Cache briefly so we stop hammering the pooler (which drops idle connections).
  if (cache && Date.now() - cache.at < CACHE_MS) return cache.value;
  let rows: { id: number; key: string; value: string }[] = [];
  try {
    rows = await db.select().from(settings);
  } catch (err) {
    // Pooler blip? Fall back to the last good copy, or the built-in defaults,
    // so the whole site doesn't 500 just because one query timed out.
    console.warn("[settings] db unavailable, using cached/defaults:", (err as Error).message);
    if (cache) return cache.value;
    return DEFAULT_SETTINGS;
  }
  const map: Record<string, string> = {};
  for (const r of rows) map[r.key] = r.value;
  const s: SiteSettings = { ...DEFAULT_SETTINGS };
  try {
    if (map.nav) s.nav = JSON.parse(map.nav);
    if (map.delivery_bands) s.deliveryBands = JSON.parse(map.delivery_bands);
  } catch {
    /* keep defaults */
  }
  s.siteName = map.site_name ?? s.siteName;
  s.tagline = map.tagline ?? s.tagline;
  s.whatsapp = map.whatsapp ?? s.whatsapp;
  s.primary = map.primary ?? s.primary;
  s.accent = map.accent ?? s.accent;
  s.radius = map.radius ?? s.radius;
  s.commission = map.commission ? Number(map.commission) : s.commission;
  s.mpesaTill = map.mpesa_till ?? s.mpesaTill;
  s.payOnDeliveryEnabled =
    map.pay_on_delivery_enabled === "true" ? true : map.pay_on_delivery_enabled === "false" ? false : s.payOnDeliveryEnabled;
  s.footerNote = map.footer_note ?? s.footerNote;
  cache = { at: Date.now(), value: s };
  return s;
}

export function themeVars(s: SiteSettings): Record<string, string> {
  return {
    // raw, admin-supplied brand colours — the dark theme derives lifted
    // variants from these via color-mix so the panel still propagates.
    "--km-primary-raw": s.primary,
    "--km-accent-raw": s.accent,
    "--km-ink": "#121a16",
    "--km-radius": s.radius,
  };
}
