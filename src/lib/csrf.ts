import "server-only";
import { NextResponse } from "next/server";

const UNSAFE_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

/** Best-effort request origin (scheme + host). */
function requestOrigin(req: Request): string | null {
  const proto =
    req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() ||
    new URL(req.url).protocol.replace(":", "");
  const host =
    req.headers.get("x-forwarded-host")?.split(",")[0]?.trim() ||
    req.headers.get("host") ||
    new URL(req.url).host;
  if (!proto || !host) return null;
  return `${proto}://${host}`;
}

/**
 * Reject cross-site/cross-origin state-changing requests for cookie-authenticated APIs.
 * Returns a 403 response when the request should be blocked, or null when allowed.
 */
export function rejectCrossSite(req: Request): NextResponse | null {
  if (!UNSAFE_METHODS.has(req.method.toUpperCase())) return null;

  // Strong browser signal: block explicit cross-site requests.
  const fetchSite = req.headers.get("sec-fetch-site");
  if (fetchSite === "cross-site") {
    return NextResponse.json({ ok: false, error: "Cross-origin request blocked" }, { status: 403 });
  }

  const expected = requestOrigin(req);
  const origin = req.headers.get("origin");

  if (origin) {
    try {
      if (expected && new URL(origin).origin === new URL(expected).origin) return null;
    } catch {
      /* fall through to block */
    }
    return NextResponse.json({ ok: false, error: "Cross-origin request blocked" }, { status: 403 });
  }

  // No Origin: fall back to Referer when present.
  const referer = req.headers.get("referer");
  if (referer) {
    try {
      if (expected && new URL(referer).origin === new URL(expected).origin) return null;
    } catch {
      /* fall through */
    }
    return NextResponse.json({ ok: false, error: "Cross-origin request blocked" }, { status: 403 });
  }

  // Non-browser/unknown contexts may omit Origin/Referer. For cookie-authenticated
  // APIs this is safest to block, but allow when Sec-Fetch-Site indicates same-origin/same-site.
  if (fetchSite === "same-origin" || fetchSite === "same-site" || fetchSite === "none") return null;

  return NextResponse.json({ ok: false, error: "Cross-origin request blocked" }, { status: 403 });
}
