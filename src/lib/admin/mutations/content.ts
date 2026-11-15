import { NextResponse } from "next/server";
import { db } from "@/db";
import { banners, homepageSections, zones } from "@/db/schema";
import { asc, eq } from "drizzle-orm";
import { adminOk, auditAdminAction, type AdminUser } from "@/lib/adminApi";
import { upsertSetting } from "./helpers";

const ok = () => adminOk();

export async function handleSaveSettings(admin: AdminUser, body: Record<string, unknown>) {
  if (typeof body.siteName === "string" && body.siteName.trim()) await upsertSetting("site_name", body.siteName.trim());
  if (typeof body.tagline === "string") await upsertSetting("tagline", body.tagline);
  if (typeof body.whatsapp === "string") await upsertSetting("whatsapp", body.whatsapp);
  if (typeof body.mpesaTill === "string") await upsertSetting("mpesa_till", body.mpesaTill);
  if (typeof body.footerNote === "string") await upsertSetting("footer_note", body.footerNote);
  if (typeof body.commission === "number") await upsertSetting("commission", String(body.commission));
  if (/^#[0-9a-fA-F]{6}$/.test(String(body.primary ?? ""))) await upsertSetting("primary", String(body.primary));
  if (/^#[0-9a-fA-F]{6}$/.test(String(body.accent ?? ""))) await upsertSetting("accent", String(body.accent));
  if (typeof body.radius === "string" && /\d/.test(String(body.radius))) await upsertSetting("radius", String(body.radius));
  await auditAdminAction(admin, "saveSettings", "settings", null, {
    fields: Object.keys(body).filter((k) => k !== "action"),
  });
  return ok();
}

export async function handleBannerAdd(admin: AdminUser, body: Record<string, unknown>) {
  const title = String(body.title ?? "").trim();
  if (title.length < 2) return NextResponse.json({ ok: false, error: "Banner needs a title" }, { status: 400 });
  const [zone] = await db.select().from(zones).where(eq(zones.isActive, true)).limit(1);
  await db.insert(banners).values({
    title,
    subtitle: String(body.subtitle ?? ""),
    image: String(body.image ?? ""),
    ctaText: String(body.ctaText ?? ""),
    ctaLink: String(body.ctaLink ?? "/"),
    zoneId: zone?.id ?? null,
    startsAt: new Date(),
    endsAt: new Date(Date.now() + 7 * 24 * 3600_000),
    sortOrder: 99,
    isActive: true,
  });
  await auditAdminAction(admin, "bannerAdd", "banner", null, { title });
  return ok();
}

export async function handleBannerToggle(admin: AdminUser, body: Record<string, unknown>) {
  const [b] = await db.select().from(banners).where(eq(banners.id, Number(body.id)));
  if (!b) return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });
  await db.update(banners).set({ isActive: !b.isActive }).where(eq(banners.id, b.id));
  await auditAdminAction(admin, "bannerToggle", "banner", b.id, { isActive: !b.isActive });
  return ok();
}

export async function handleBannerDelete(admin: AdminUser, body: Record<string, unknown>) {
  await db.delete(banners).where(eq(banners.id, Number(body.id)));
  await auditAdminAction(admin, "bannerDelete", "banner", Number(body.id));
  return ok();
}

export async function handleSectionToggle(admin: AdminUser, body: Record<string, unknown>) {
  const [s] = await db.select().from(homepageSections).where(eq(homepageSections.key, String(body.key)));
  if (!s) return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });
  await db.update(homepageSections).set({ isEnabled: !s.isEnabled }).where(eq(homepageSections.id, s.id));
  await auditAdminAction(admin, "sectionToggle", "homepage_section", s.id, { key: s.key, isEnabled: !s.isEnabled });
  return ok();
}

export async function handleSectionMove(admin: AdminUser, body: Record<string, unknown>) {
  const dir = Number(body.dir) === -1 ? -1 : 1;
  const all = await db.select().from(homepageSections).orderBy(asc(homepageSections.sortOrder));
  const idx = all.findIndex((s) => s.key === String(body.key));
  const jdx = idx + dir;
  if (idx < 0 || jdx < 0 || jdx >= all.length) return NextResponse.json({ ok: false, error: "Can't move" }, { status: 400 });
  const a = all[idx];
  const b = all[jdx];
  await db.update(homepageSections).set({ sortOrder: b.sortOrder }).where(eq(homepageSections.id, a.id));
  await db.update(homepageSections).set({ sortOrder: a.sortOrder }).where(eq(homepageSections.id, b.id));
  await auditAdminAction(admin, "sectionMove", "homepage_section", a.id, { key: a.key, dir });
  return ok();
}
