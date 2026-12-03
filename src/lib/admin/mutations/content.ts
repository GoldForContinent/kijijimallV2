import { NextResponse } from "next/server";
import { db } from "@/db";
import { banners, homepageSections, zones } from "@/db/schema";
import { asc, eq } from "drizzle-orm";
import { adminOk, auditAdminAction, type AdminUser } from "@/lib/adminApi";
import { normaliseImageUrl } from "@/lib/imageValidation";
import { upsertSetting } from "./helpers";
import { getInt, getNumber, getString, getTrimmedString } from "./validate";

type SaveSettingsInput = {
  siteName?: string;
  tagline?: string;
  whatsapp?: string;
  mpesaTill?: string;
  payOnDeliveryEnabled?: boolean;
  footerNote?: string;
  commission?: number;
  primary?: string;
  accent?: string;
  radius?: string;
};
type BannerAddInput = { title: string; subtitle: string; image: string; ctaText: string; ctaLink: string };
type IdInput = { id: number };
type SectionKeyInput = { key: string };
type SectionMoveInput = { key: string; dir: -1 | 1 };

const ok = () => adminOk();

function parseSaveSettings(body: Record<string, unknown>): SaveSettingsInput {
  return {
    siteName: typeof body.siteName === "string" ? body.siteName.trim() : undefined,
    tagline: typeof body.tagline === "string" ? body.tagline : undefined,
    whatsapp: typeof body.whatsapp === "string" ? body.whatsapp : undefined,
    mpesaTill: typeof body.mpesaTill === "string" ? body.mpesaTill : undefined,
    payOnDeliveryEnabled:
      typeof body.payOnDeliveryEnabled === "boolean" ? body.payOnDeliveryEnabled : undefined,
    footerNote: typeof body.footerNote === "string" ? body.footerNote : undefined,
    commission: typeof body.commission === "number" ? body.commission : undefined,
    primary: typeof body.primary === "string" ? body.primary : undefined,
    accent: typeof body.accent === "string" ? body.accent : undefined,
    radius: typeof body.radius === "string" ? body.radius : undefined,
  };
}

export async function handleSaveSettings(admin: AdminUser, body: Record<string, unknown>) {
  const input = parseSaveSettings(body);
  if (input.siteName) await upsertSetting("site_name", input.siteName);
  if (input.tagline !== undefined) await upsertSetting("tagline", input.tagline);
  if (input.whatsapp !== undefined) await upsertSetting("whatsapp", input.whatsapp);
  if (input.mpesaTill !== undefined) await upsertSetting("mpesa_till", input.mpesaTill);
  if (input.payOnDeliveryEnabled !== undefined)
    await upsertSetting("pay_on_delivery_enabled", String(input.payOnDeliveryEnabled));
  if (input.footerNote !== undefined) await upsertSetting("footer_note", input.footerNote);
  if (input.commission !== undefined) await upsertSetting("commission", String(input.commission));
  if (/^#[0-9a-fA-F]{6}$/.test(String(input.primary ?? ""))) await upsertSetting("primary", String(input.primary));
  if (/^#[0-9a-fA-F]{6}$/.test(String(input.accent ?? ""))) await upsertSetting("accent", String(input.accent));
  if (input.radius !== undefined && /\d/.test(String(input.radius))) await upsertSetting("radius", String(input.radius));
  await auditAdminAction(admin, "saveSettings", "settings", null, {
    fields: Object.keys(body).filter((k) => k !== "action"),
  });
  return ok();
}

export async function handleBannerAdd(admin: AdminUser, body: Record<string, unknown>) {
  const rawImage = getString(body, "image");
  const image = rawImage ? normaliseImageUrl(rawImage) : "";
  if (rawImage && !image)
    return NextResponse.json(
      { ok: false, error: "Use a valid banner image link (https on an approved host, or a site image path)." },
      { status: 400 }
    );
  const input: BannerAddInput = {
    title: getTrimmedString(body, "title"),
    subtitle: getString(body, "subtitle"),
    image: image ?? "",
    ctaText: getString(body, "ctaText"),
    ctaLink: getString(body, "ctaLink", "/"),
  };
  if (input.title.length < 2) return NextResponse.json({ ok: false, error: "Banner needs a title" }, { status: 400 });
  const [zone] = await db.select().from(zones).where(eq(zones.isActive, true)).limit(1);
  await db.insert(banners).values({
    title: input.title,
    subtitle: input.subtitle,
    image: input.image,
    ctaText: input.ctaText,
    ctaLink: input.ctaLink,
    zoneId: zone?.id ?? null,
    startsAt: new Date(),
    endsAt: new Date(Date.now() + 7 * 24 * 3600_000),
    sortOrder: 99,
    isActive: true,
  });
  await auditAdminAction(admin, "bannerAdd", "banner", null, { title: input.title });
  return ok();
}

export async function handleBannerToggle(admin: AdminUser, body: Record<string, unknown>) {
  const input: IdInput = { id: getInt(body, "id") };
  const [b] = await db.select().from(banners).where(eq(banners.id, input.id));
  if (!b) return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });
  await db.update(banners).set({ isActive: !b.isActive }).where(eq(banners.id, b.id));
  await auditAdminAction(admin, "bannerToggle", "banner", b.id, { isActive: !b.isActive });
  return ok();
}

export async function handleBannerDelete(admin: AdminUser, body: Record<string, unknown>) {
  const input: IdInput = { id: getInt(body, "id") };
  await db.delete(banners).where(eq(banners.id, input.id));
  await auditAdminAction(admin, "bannerDelete", "banner", input.id);
  return ok();
}

export async function handleSectionToggle(admin: AdminUser, body: Record<string, unknown>) {
  const input: SectionKeyInput = { key: getString(body, "key") };
  const [s] = await db.select().from(homepageSections).where(eq(homepageSections.key, input.key));
  if (!s) return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });
  await db.update(homepageSections).set({ isEnabled: !s.isEnabled }).where(eq(homepageSections.id, s.id));
  await auditAdminAction(admin, "sectionToggle", "homepage_section", s.id, { key: s.key, isEnabled: !s.isEnabled });
  return ok();
}

export async function handleSectionMove(admin: AdminUser, body: Record<string, unknown>) {
  const input: SectionMoveInput = { key: getString(body, "key"), dir: getNumber(body, "dir") === -1 ? -1 : 1 };
  const all = await db.select().from(homepageSections).orderBy(asc(homepageSections.sortOrder));
  const idx = all.findIndex((s) => s.key === input.key);
  const jdx = idx + input.dir;
  if (idx < 0 || jdx < 0 || jdx >= all.length) return NextResponse.json({ ok: false, error: "Can't move" }, { status: 400 });
  const a = all[idx];
  const b = all[jdx];
  await db.update(homepageSections).set({ sortOrder: b.sortOrder }).where(eq(homepageSections.id, a.id));
  await db.update(homepageSections).set({ sortOrder: a.sortOrder }).where(eq(homepageSections.id, b.id));
  await auditAdminAction(admin, "sectionMove", "homepage_section", a.id, { key: a.key, dir: input.dir });
  return ok();
}
