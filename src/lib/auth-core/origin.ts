/** Prefer the canonical site URL so auth links never point at a preview host. */
export function appOrigin(req: Request): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim() || process.env.SITE_URL?.trim();
  if (configured) {
    try {
      return new URL(configured).origin;
    } catch {
      /* fall through to the request host */
    }
  }
  return new URL(req.url).origin;
}
