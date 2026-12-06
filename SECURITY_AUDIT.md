# Security audit policy

## CI gate

The `Security Audit` workflow gates on **production dependencies only**:

```bash
npm audit --omit=dev --audit-level=high
```

This is the dependency graph that Vercel installs and ships to users. It currently reports **0 vulnerabilities**.

Development tooling is audited separately in CI as a **non-blocking report** so advisories stay visible without blocking every push.

## Accepted dev-only advisory

### GHSA-fc5q-39xc-vjpf — `picomatch` ReDoS

Affected chain:

```text
vitest / vite / tinyglobby / typescript-eslint / eslint-config-next
  -> picomatch (all published versions through 4.0.7)
```

Why it is accepted for now:

- `picomatch` is only present in `devDependencies`; it is not part of the production dependency graph or the deployed server bundle.
- The advisory affects **all published versions** of `picomatch` (latest checked: `4.0.7`). There is no patched release to upgrade to.
- `npm audit fix --force` proposes a breaking downgrade to `vitest@3.1.4`. That would change the test runner and still does not remove the upstream root cause.
- Production installs and builds use `npm ci` with the committed lockfile and remain clean.

Compensating controls:

- CI blocks on `npm audit --omit=dev --audit-level=high`.
- CI prints a non-blocking summary of dev-only advisories on every push.
- The weekly scheduled audit still runs.
- Upgrade paths are rechecked when `picomatch`, `vite`, `vitest`, or `typescript-eslint` publish a patched release.

To verify locally:

```bash
npm run audit:prod   # blocking, mirrors CI
npm run audit:dev    # reports dev-only advisories
```

Remove this exception once an upstream patched version is available.

## Live production posture

Verified against `https://patakaribu.co.ke` on 30 November 2026.

### Transport

- Vercel serves a valid Let's Encrypt certificate for `patakaribu.co.ke` (issuer `YR1`, valid 28 Nov 2026 to 26 Feb 2027). Vercel renews it automatically.
- Plain HTTP returns `308` to `https://patakaribu.co.ke/`.
- `Strict-Transport-Security: max-age=31536000; includeSubDomains` is sent in production.

### Edge protection

- The site is behind the Vercel Firewall. Vercel applies platform-wide DDoS mitigation to every plan and offers WAF custom rules, IP blocking, managed rulesets and Attack Mode from the project's Firewall dashboard.
- No Cloudflare proxy is required. Adding one is optional, but it means moving DNS to Cloudflare, recreating the Resend and verification records, and keeping SSL mode on Full (strict).

### Application headers

- `Content-Security-Policy` denies framing and objects. `script-src` still needs `'unsafe-inline'` for Next.js bootstrap scripts, so CSP is a defence-in-depth layer rather than the main XSS control. `script-src-attr 'none'` additionally blocks inline event-handler attributes without breaking the bootstrap scripts. `'unsafe-eval'` is allowed only in development for React Refresh; production does not include it.
- `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, a restricted `Permissions-Policy`, `Cross-Origin-Opener-Policy`, `Cross-Origin-Resource-Policy: same-origin` and `X-Permitted-Cross-Domain-Policies` are set.
- `X-Powered-By` is disabled so the framework version is not advertised.

### Image input validation

- `src/lib/imageValidation.ts` is the single validator for user-supplied images. Link images must be site-local paths or HTTPS URLs on the same Supabase/Unsplash hosts the image optimiser and CSP allow; uploaded data URLs must declare PNG/JPEG/WebP, contain valid base64, match the format's magic bytes and stay under the route cap (700 KB decoded for prescriptions, 1.5 MB for marketplace posts).
- The validator is used by marketplace listings, housing listings and photo tours, store photos, admin banners and pharmacy prescription uploads. `test/image-validation.test.ts` covers unsafe schemes, spoofed hosts, fake image payloads and oversize uploads.
- Marketplace posts now take up to five real photos from the seller's device. The browser resizes each one to a modest JPEG, `src/lib/listings.ts` re-validates every data URL, enforces the 5-photo and 2.5 MB total payload caps, and `src/lib/supabase/storage.ts` uploads the bytes to the public `product-images` Supabase bucket under server-generated UUID paths. Only public URLs are stored. The first photo is the card cover (`listings.image`); the rest go to `listing_photos` in the same database transaction. A failed insert removes every object uploaded for that request.
- Image-specific abuse controls: no SVG or GIF (JPEG/PNG/WebP only), magic-byte checks reject spoofed file types, per-file and total size caps protect memory and Vercel's request body limit, the 15-posts/hour/IP listing cap bounds storage growth, filenames are never trusted, and browser re-encoding strips EXIF/GPS metadata before upload.
- `zod` is now declared directly in `package.json` (it was used by `src/lib/validations.ts` but only available transitively). The unused `better-sqlite3` dev dependency was removed, and `cross-spawn` is pinned past the Windows command-injection advisory via `overrides`.

### Privacy and health-data retention

- `/privacy` is a real policy page linked from the footer and `sitemap.ts`. It explains account, order, listing, pharmacy and rider-location data, who receives it, legal bases, cookies, retention and ODPC rights.
- `src/lib/consultations/policy.ts` defines the retention constants: prescription images and symptom notes are cleared after 30 days; completed consultation records not linked to an order are deleted after 365 days.
- `src/lib/consultations/retention.ts` runs a low-frequency opportunistic sweep (2% of pharmacy submissions), and `npm run db:prune:consultations` runs the same policy as a manual/scheduled SQL job.

### Signup and sign-in

- New accounts use Supabase Auth with required email confirmation. Legacy accounts use per-password-salt scrypt hashes.
- Session cookies are `HttpOnly`, `Secure` in production and `SameSite=Lax`, and their payload is HMAC-signed. Changing a legacy password bumps `sessionVersion` and signs out other devices. The Supabase `sb-*-auth-token` cookies are forced to the same flags by `src/lib/supabase/cookieFlags.ts` in middleware and server clients, so page scripts cannot read the auth token.
- State-changing auth routes use a same-origin CSRF guard. Login, signup, resend and password responses send `Cache-Control: no-store`.
- Brute-force limits are stored in Postgres: login is limited per identifier and per IP, signup and resend have their own per-address, per-IP and shared budgets.
- Unknown-account login attempts perform the same scrypt work as real accounts, so response timing does not reveal which accounts exist.
- Demo sign-in is disabled unless `DEMO_LOGIN=true`; production does not render the demo account list.
- Production refuses to sign sessions with the public development secret. It uses `SESSION_SECRET`, falls back to the database password, and fails closed if neither exists.

### Admin two-step verification

- Admins can enrol a TOTP authenticator from **Account → Security**. Factors live in Supabase Auth; the app stores only hashed, single-use recovery codes (`mfa_recovery_codes`).
- A linked admin with a verified factor stays at AAL1 after the password step. `/api/login` returns a code challenge and does not issue the signed session cookie until the TOTP code or a recovery code passes.
- `getSessionUser` and `getSessionWithData` refuse an AAL1 admin session, so `/admin` and every admin API fail closed instead of trusting the password-only Supabase cookie.
- Enrolling, disabling and regenerating codes bump `sessionVersion` and reissue the app cookie, which invalidates older cookies. A recovery code removes the factor and asks the admin to enrol again.
- There is no custom MFA secret store and no plaintext recovery code in the database.

### Self-service password reset

- `/forgot-password` always returns the same response, whether or not the address has an account.
- Reset requests are limited per address, per IP and by the shared email-send budget in `auth_events`; the response is `no-store`.
- Linked accounts use a Supabase Auth recovery email. Legacy accounts get an unlinked Supabase identity so the email can be delivered; `users.auth_user_id` is linked only after the emailed link is completed and a new password is saved.
- Recovery links are handled in two ways: a PKCE `code` through `/auth/callback`, or implicit-flow tokens in the URL fragment through `/auth/recovery`, which stores a cookie session before `/reset-password` loads.
- Completing a reset clears any legacy scrypt hash, bumps `sessionVersion`, signs out the recovery session and sends the person to `/login?reset=1`.

### Recommended follow-up

1. Enrol the production admin in two-step verification from **Account → Security** and store the recovery codes offline.
2. Turn on Supabase Auth's leaked-password protection and raise the password minimum above 8 characters.
3. Add Vercel Firewall rules that rate-limit `/api/login`, `/api/signup`, `/api/forgot-password` and `/api/resend-verification` at the edge, and enable Attack Mode during abuse.
4. Add a CAA record that allows only the certificate authorities in use.
5. Move DMARC from `p=none` to `p=quarantine`, then `p=reject`, after reviewing reports.
6. Consider Cloudflare Turnstile or Vercel BotID on signup and login if automated signups become a problem.
7. Re-test the full MFA and reset flows against production after the next deploy, including a recovery-code sign-in.
