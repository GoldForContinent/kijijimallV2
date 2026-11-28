/** Public, canonical site URL used by sitemap, robots and metadata. */
export const FALLBACK_SITE_ORIGIN = "https://patakaribu.co.ke";

export function siteOrigin(configured?: string): string {
  const raw = configured?.trim();
  if (raw) {
    try {
      /* www is a redirect host, never a canonical sitemap/metadata host. */
      return new URL(raw).origin.replace("://www.", "://");
    } catch {
      /* fall through to the canonical origin */
    }
  }
  return FALLBACK_SITE_ORIGIN;
}

export function siteUrl(path: string, configured?: string): string {
  return new URL(path, `${siteOrigin(configured)}/`).toString();
}
