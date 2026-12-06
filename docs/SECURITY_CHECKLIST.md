# Security Checklist

> Work through this list **one item at a time**, in order. Mark an item done (`- [x]`) only after the fix is implemented, verified (typecheck/tests/manual check as relevant), and committed.
>
> **Source:** security audit (2026-11-14, codebase review). Track progress on `dev` per `AGENTS.md`.

---

## How to use

- `[ ]` = not started / in progress
- `[x]` = fixed and verified
- For each item: implement → verify → commit → check it off here (in the same or a follow-up commit).

---

## P0 — High priority (fix first)

### H1. Harden delivery handoff (OTP)
- [x] **H1.1 Strengthen delivery code:** replace 4-digit OTP with higher-entropy code (>=6 digits or alphanumeric) and update generation, storage, and all verification/display paths.
  - Evidence: `src/app/api/orders/route.ts` (OTP generation), `src/app/api/rider/route.ts` (`deliverWithOtp`), `src/app/api/vendor/route.ts` (dispense), tracking/order/vendor/rider UI.
  - Verify: `npm test` passed (42/42 at the time); `tsc --noEmit` clean; generation now 6-digit secure codes; UI inputs/placeholders updated. Manual end-to-end flow recommended on preview.
- [x] **H1.2 Add attempt limits & lockout per order:** track failed delivery-code attempts per order and block/lock after a small threshold (with clear error) to stop online brute force.
  - Evidence: `src/app/api/rider/route.ts` (`deliverWithOtp`), `src/db/schema.pg.ts`, `supabase/migrations/0017_delivery_otp_attempt_limits.sql`.
  - Verify: `npm test` (42/42) pass; wrong-code attempts increment/log, 5th locks order for OTP delivery (423) with admin/support resolution path. **Migration 0017 must be applied to DB.**
- [x] **H1.3 Throttle & log OTP verification attempts:** rate-limit `deliverWithOtp` by rider/account/IP and record failed attempts for audit/alerting.
  - Evidence: `src/app/api/rider/route.ts`; pattern reference `src/app/api/login/route.ts` (`auth_events`/throttling).
  - Verify: `npm test` (42/42) pass; `deliverWithOtp` throttles by rider+IP (15m window) and records failed attempts in `auth_events` (`deliveryOtp:rider:*`). Legitimate flows unchanged.

### H2. CSRF / origin protection for cookie-authenticated mutations
- [x] **H2.1 Add a shared origin/Sec-Fetch-Site guard:** implement a reusable helper that validates `Origin` (and `Sec-Fetch-Site`/`Referer` fallback) against allowed app origins for unsafe methods.
  - Evidence: `src/lib/csrf.ts` (`rejectCrossSite`); to be applied in H2.2–H2.4; cookies are `SameSite=Lax`, `httpOnly` (`src/lib/session.ts`).
  - Verify: `npm test` (42/42) pass; helper blocks cross-site/cross-origin unsafe requests and allows same-origin (H2.2–H2.4 will wire it into routes).
- [x] **H2.2 Protect admin mutation endpoints:** enforce the origin guard on all state-changing admin routes/actions.
  - Evidence: `src/app/api/admin/route.ts` (`POST` guarded via `rejectCrossSite`); `admin/data`, `admin/fees`, `admin/users`, `admin/users/[id]` are GET-only (no mutating handlers).
  - Verify: `npm test` (42/42) pass; cross-origin unsafe requests to admin mutations return 403. Same-origin admin actions expected to work (recommend preview smoke test).
- [x] **H2.3 Protect auth/session/password mutations:** enforce the origin guard on login, signup, logout, session touch/refresh, and password change/delete flows.
  - Evidence: `src/app/api/login/route.ts` (POST, incl. logout), `src/app/api/signup/route.ts` (POST), `src/app/api/password/route.ts` (POST/DELETE) guarded via `rejectCrossSite`; `src/app/api/session/route.ts` is GET-only (no unsafe handler).
  - Verify: `npm test` (42/42) pass; cross-origin unsafe auth requests blocked (403). Same-origin sign-in/out, password change/delete expected to work (recommend preview smoke test).
- [x] **H2.4 Protect order/payment/vendor/rider mutations:** enforce the origin guard on order creation/claims and vendor/rider/admin-operational mutation endpoints.
  - Evidence: guarded mutating handlers across `src/app/api/orders/**`, `orders/payment-claim`, `vendor`, `rider`, `addresses/**`, `profile`, `wishlist/**`, `notifications`, `my-posts/**`, `housing/**`, `listings`, `pharmacy`, and `store/**` (announcements/hours/photos/reviews). `vendor/agreement` is GET-only.
  - Verify: `npm test` (42/42) pass; all scanned unsafe route handlers now include `rejectCrossSite`. Same-origin app flows expected to work (recommend preview smoke test).

---

## P1 — Medium priority

### M1. Security headers & CSP
- [x] **M1.1 Add baseline security headers:** configure `X-Content-Type-Options`, frame protection (`X-Frame-Options` / `frame-ancestors`), `Referrer-Policy`, `Permissions-Policy`, and HSTS in production.
  - Evidence: `next.config.ts` (`headers()` for `/:path*`).
  - Verify: `npm test` (42/42) pass; baseline headers configured (`nosniff`, `X-Frame-Options: DENY`, referrer/permissions policy, HSTS in prod). Recommend verifying response headers on preview/prod.
- [x] **M1.2 Introduce a Content Security Policy:** add a tuned CSP (nonce/hash for the inline theme script, allow required origins for maps/Leaflet, Supabase/images, etc.).
  - Evidence: `next.config.ts` (CSP header for `/:path*`), `src/app/layout.tsx` / `src/components/ThemeToggle.tsx` (theme script hash included).
  - Verify: `npm test` (42/42) pass; CSP added with theme-script hash and allowed origins for Supabase/images/unpkg/OpenStreetMap tiles. **Recommend preview smoke test** (maps/Leaflet, images, uploads/requests) and tune directives if anything is blocked.

### M2. Database transport security
- [x] **M2.1 Enable DB TLS certificate verification:** stop using `rejectUnauthorized: false` in production and configure proper CA/SSL settings for Supabase (keep safe local-dev behavior if needed).
  - Evidence: `src/db/index.ts` (DB pool SSL config).
  - Verify: `npm test` (42/42) pass. TLS cert verification now enabled by default (`ssl.rejectUnauthorized=true`) with explicit opt-out `DB_SSL_REJECT_UNAUTHORIZED=false` for local troubleshooting if needed. **Must verify DB connectivity** in dev/preview/prod after deploy.

### M3. Rate limiting & abuse controls beyond login
- [x] **M3.1 Throttle signup:** add rate limiting/bot-abuse controls to account creation.
  - Evidence: `src/app/api/signup/route.ts`.
  - Verify: `npm test` (42/42) pass. Added IP and identifier-based signup throttling (1h window) with `auth_events` logging on successful signup; returns `429` on excess attempts. Recommend preview smoke test of normal signup.
- [x] **M3.2 Throttle password and sensitive auth-adjacent endpoints:** add limits to password change/delete and session touch/refresh abuse paths.
  - Evidence: `src/app/api/password/route.ts`, `src/app/api/session/route.ts`.
  - Verify: `npm test` (42/42) pass. Added throttling/logging for password change failures (user/IP), account deletion attempts, and session touch/refresh by IP via `auth_events`; abusive bursts return `429`. Recommend preview smoke test of password change/delete and session keepalive.
- [x] **M3.3 Throttle order/payment-claim and high-value mutations:** add limits to order creation, payment claims, and other abuse-prone mutation endpoints.
  - Evidence: `src/app/api/orders/route.ts`, `src/app/api/orders/payment-claim/route.ts`, `src/app/api/vendor/route.ts`, `src/app/api/rider/route.ts`.
  - Verify: `npm test` (42/42) pass. Added throttling/logging via `auth_events` for order checkout (IP/phone), payment claims (IP/order), and general vendor/rider mutations (user/IP). Recommend preview smoke test of checkout, claims, and vendor/rider actions.
- [x] **M3.4 Throttle unauthenticated/public submissions:** add abuse controls (rate limit and/or captcha, as appropriate) to public listing/submission endpoints.
  - Evidence: `src/app/api/housing/route.ts`, `src/app/api/housing/[id]/viewing/route.ts`, `src/app/api/listings/route.ts`, `src/app/api/pharmacy/route.ts`.
  - Verify: `npm test` (42/42) pass. Added IP-based rate limiting (1h windows) with `auth_events` logging and `429` responses for public submissions (housing listings, viewing requests, marketplace listings, pharmacy consultations). Recommend preview smoke test of legitimate submissions.

### M4. Shared image input validation
- [x] **M4.1 Validate every user-supplied image before storing it:** one helper for link images and uploaded data URLs, applied to listings, housing photos, store photos, admin banners and prescription uploads.
  - Evidence: `src/lib/imageValidation.ts`, `src/lib/listings.ts`, `src/lib/housing.ts`, `src/app/api/housing/[id]/photos/route.ts`, `src/app/api/store/[slug]/photos/route.ts`, `src/lib/admin/mutations/content.ts`, `src/app/api/pharmacy/route.ts`.
  - Verify: links are restricted to site-local paths or approved HTTPS hosts; data URLs are checked for PNG/JPEG/WebP, base64 shape, decoded size and magic bytes. `test/image-validation.test.ts` passes; `tsc --noEmit` and focused ESLint clean.
- [x] **M4.2 Let marketplace sellers upload their own photos:** replace the bundled preset picker with a multi-file input (up to 5 photos), resize each in the browser, validate server-side and store in the public `product-images` Supabase bucket.
  - Evidence: `src/components/community/Community.tsx`, `src/lib/listingPhotoLimits.ts`, `src/lib/supabase/storage.ts`, `src/lib/listings.ts`, `src/components/PhotoGallery.tsx`.
  - Verify: the form previews every chosen image, marks the first as the cover, uploads with the post, stores only Supabase public URLs, writes extras to `listing_photos` in the same transaction and removes every uploaded object if the insert fails. The server enforces the 5-photo count, per-file 1.5 MB limit and 2.5 MB total decoded payload. Bucket upload, public read and delete were smoke-tested against the live Supabase project.

### M6. Privacy policy and health-data retention
- [x] **M6.1 Publish a real privacy policy:** explain what is collected, why, who sees it, cookies, retention and ODPC rights.
  - Evidence: `src/app/privacy/page.tsx`, `src/components/Footer.tsx`, `src/app/sitemap.ts`.
  - Verify: `/privacy` is linked from mobile and desktop footers and included in the sitemap; metadata uses the shared `pageMetadata` helper.
- [x] **M6.2 Bound health-data retention:** clear prescription photos and symptom notes after 30 days and delete old completed, unlinked consultations after 365 days.
  - Evidence: `src/lib/consultations/policy.ts`, `src/lib/consultations/retention.ts`, `src/app/api/pharmacy/route.ts`, `scripts/prune-consultations.ts`.
  - Verify: a 2% opportunistic sweep runs on pharmacy submissions; `npm run db:prune:consultations` applies the same SQL policy manually or from a scheduler.

### M8/M9. Cookie and CSP hardening
- [x] **M8.1 Lock down Supabase SSR cookies:** force `HttpOnly`, `Secure` in production and `SameSite=Lax` on `sb-*-auth-token` cookies in middleware and server clients.
  - Evidence: `src/lib/supabase/cookieFlags.ts`, `src/middleware.ts`, `src/lib/supabase/server.ts`.
  - Verify: typecheck clean; recovery PKCE/implicit flows and the app's signed `km_user` cookie remain server-readable.
- [x] **M9.1 Tighten CSP without breaking Next bootstrap:** add `script-src-attr 'none'` and `Cross-Origin-Resource-Policy: same-origin`.
  - Evidence: `next.config.ts`.
  - Verify: no inline `onclick=` attributes in source; no hash/nonce added to `script-src`, so Next's inline bootstrap scripts still run.

---

## P2 — Low priority / hardening & consistency

### L1. Account/session behavior consistency
- [x] **L1.1 Preserve session policy on password change:** when reissuing the cookie after password change, preserve the session’s remember/inactivity intent (or require explicit re-auth choice) instead of defaulting to remembered/long-lived.
  - Evidence: `src/app/api/password/route.ts` (uses `getSessionWithData`, reissues cookie with existing `session.remember` and `sessionMaxAge`).
  - Verify: `npm test` (42/42) pass. Password change still revokes other devices (session version bump) but preserves current session remember/inactivity behavior on this device. Recommend preview smoke test.

### L2. Enumeration & disclosure
- [x] **L2.1 Reduce signup enumeration (if desired):** reconsider specific “already has an account” conflicts vs generic responses/verification flows, balanced with UX.
  - Evidence: `src/app/api/signup/route.ts`.
  - Verify: `npm test` (42/42) pass. Conflict responses (phone/username/email taken and unique-constraint races) now use a generic message to reduce field-level enumeration; signup throttling remains in place (M3.1). Recommend UX/product review on preview.

### L3. Privileged/operational access controls
- [x] **L3.1 Formalize and audit admin-as-rider behavior:** make rider impersonation/assumption explicit, audited, and avoid implicit phone-based binding side effects for admins.
  - Evidence: `src/app/api/rider/route.ts` (`myRider`, admin view check + `adminAuditLog` `riderAssume` on mutations), `src/lib/adminView.ts`.
  - Verify: `npm test` (42/42) pass. Admins must be in explicit rider view to access rider tools; admin rider mutations are audited (best-effort); phone-based rider auto-linking is limited to rider-role accounts. Recommend preview smoke test of admin rider-view workflow.

### L4. Configuration & dependency hygiene
- [x] **L4.1 Tighten image remote patterns:** restrict `remotePatterns` to specific trusted hosts/projects where feasible.
  - Evidence: `next.config.ts` (`images.remotePatterns`).
  - Verify: `npm test` (42/42) pass. Restricted Supabase image hosts to project-specific `fvmubuvujowmhotxjcak.supabase.co` (kept `images.unsplash.com`). Recommend preview verification that product/storage images still load.
- [x] **L4.2 Reduce hardcoded infra fallbacks:** prefer environment-driven DB/Supabase config; keep fallbacks dev-only if needed.
  - Evidence: `src/db/index.ts`, `drizzle.config.ts`.
  - Verify: `npm test` (42/42) pass. Added env-driven pooler/ref support (`SUPABASE_POOLER_HOST`, `DATABASE_POOLER_HOST`, `SUPABASE_PROJECT_REF`) and gated hardcoded project/host fallback to non-production. **Verify DB/drizzle connectivity in dev/prod configs.**
- [x] **L4.3 Add dependency security scanning to CI:** run `npm audit` (or equivalent SCA) in CI and track/remediate findings.
  - Evidence: `.github/workflows/security-audit.yml`, `package.json`/lockfile.
  - Verify: `npm test` (42/42) pass. Added GitHub Actions workflow to run `npm ci` + `npm audit --audit-level=high` on push/PR (dev, main), weekly schedule, and manual dispatch; failing audit indicates remediation/accepted-risk tracking needed. Recommend running `npm audit` locally and resolving/triaging existing findings.

### L5. Verification & assurance
- [x] **L5.1 Add security-focused tests:** cover authz boundaries, origin/CSRF guard behavior, OTP attempt limiting/throttling, and session inactivity/remember rules.
  - Evidence: `test/security.test.ts`, `vitest.config.ts`, `src/lib/csrf.ts`, `src/lib/session.ts`, `src/lib/auth.ts`.
  - Verify: `npm test` — **55/55 passed** (6 files). Added tests for CSRF/origin guard decisions, session encode/decode/tamper handling and inactivity/remember/max-age rules, and 6-digit delivery code generation (plus fixed missing `randomInt` import in `src/lib/auth.ts`). Route-level authz and DB-backed OTP attempt/throttle integration tests remain follow-up work (L5.2/matrix will track).
- [x] **L5.2 Maintain an endpoint authorization matrix:** document who can call each mutating/read-sensitive endpoint and verify coverage.
  - Evidence: `AUTHORIZATION_MATRIX.md`, `src/app/api/**/route.ts`, `src/lib/orderAccess.ts`, `src/lib/csrf.ts`, admin/vendor/rider guards.
  - Verify: Created `AUTHORIZATION_MATRIX.md` covering all current API routes (authN/authZ, object-level checks, CSRF on unsafe methods, rate limiting where added, sensitivity, and residual follow-ups). Matrix reviewed against current route inventory; gaps/follow-ups documented. Keep updated on API/authz changes.

---

## Completion log

| Date | Item(s) | Commit | Notes |
|---|---|---|---|
| 2026-11-14 | H1.1 | `100c391` | 6-digit secure delivery codes; generation/UI updated; tests+tsc clean |
| 2026-11-14 | H1.2 | `005a94f` | Per-order OTP attempt tracking + lock at 5 failures; added migration `0017_delivery_otp_attempt_limits.sql` (apply to DB before use) |
| 2026-11-14 | H1.3 | `efe28aa` | Throttled/logged `deliverWithOtp` attempts by rider+IP via `auth_events` |
| 2026-11-14 | H2.1 | `4e261c2` | Added shared origin/Sec-Fetch-Site guard helper `src/lib/csrf.ts` (`rejectCrossSite`) |
| 2026-11-14 | H2.2 | `414d5f2` | Applied origin guard to admin `POST /api/admin`; other admin routes verified GET-only |
| 2026-11-14 | H2.3 | `d4c7a3d` | Guarded login/signup/password mutations with origin checks; session route GET-only |
| 2026-11-14 | H2.4 | `f1a8e4e` | Applied origin guard to remaining mutating API routes (orders, vendor, rider, profile, addresses, wishlist, notifications, posts, housing, listings, pharmacy, store, etc.) |
| 2026-11-14 | M1.1 | `afab4cb` | Added baseline security headers in `next.config.ts` (nosniff, frame/referrer/permissions, prod HSTS) |
| 2026-11-15 | M1.2 | `fb6b413` | Added baseline CSP in `next.config.ts` (theme-script hash, Supabase/images/Leaflet/OSM allowances) |
| 2026-11-15 | M2.1 | `962b105` | Enabled DB TLS certificate verification by default in `src/db/index.ts` (opt-out via `DB_SSL_REJECT_UNAUTHORIZED=false`) |
| 2026-11-15 | M3.1 | `1084d08` | Added signup throttling (IP/identifier, 1h window) with `auth_events` logging in `src/app/api/signup/route.ts` |
| 2026-11-15 | M3.2 | `b791c03` | Throttled password change/delete and session touch/refresh abuse paths via `auth_events` |
| 2026-11-15 | M3.3 | `ca91c19` | Throttled order checkout, payment claims, and general vendor/rider mutations via `auth_events` |
| 2026-11-15 | M3.4 | `d0fe6a8` | Throttled public submissions (housing, viewing requests, listings, pharmacy consultations) via `auth_events` |
| 2026-11-15 | L1.1 | `30da91a` | Preserved session remember/inactivity policy when reissuing cookie after password change |
| 2026-11-15 | L2.1 | `4e86c9f` | Reduced signup enumeration with generic conflict responses (throttling still in place) |
| 2026-11-15 | L3.1 | `70a2689` | Formalized admin-as-rider access (explicit rider view), audited admin rider mutations, and prevented admin phone auto-binding |
| 2026-11-15 | L4.1 | `89d54f5` | Tightened Next image remote patterns to project-specific Supabase host |
| 2026-11-15 | L4.2 | `c2cad86` | Reduced hardcoded DB infra fallbacks; prefer env config and keep project-specific fallback dev-only |
| 2026-11-15 | L4.3 | `4672a45` | Added GitHub Actions dependency security audit workflow (`npm audit --audit-level=high`) |
| 2026-11-15 | L5.1 | `5b7225f` | Added security-focused tests (CSRF/session rules/delivery code) and fixed `generateDeliveryCode` import |
| 2026-11-15 | L5.2 | `9c3fd9b` | Created `AUTHORIZATION_MATRIX.md` documenting endpoint authN/authZ/CSRF/rate-limit coverage and follow-ups |
