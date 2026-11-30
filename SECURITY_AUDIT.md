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

- `Content-Security-Policy` denies framing and objects. `script-src` still needs `'unsafe-inline'` for Next.js bootstrap scripts, so CSP is a defence-in-depth layer rather than the main XSS control.
- `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, a restricted `Permissions-Policy`, `Cross-Origin-Opener-Policy` and `X-Permitted-Cross-Domain-Policies` are set.
- `X-Powered-By` is disabled so the framework version is not advertised.

### Signup and sign-in

- New accounts use Supabase Auth with required email confirmation. Legacy accounts use per-password-salt scrypt hashes.
- Session cookies are `HttpOnly`, `Secure` in production and `SameSite=Lax`, and their payload is HMAC-signed. Changing a legacy password bumps `sessionVersion` and signs out other devices.
- State-changing auth routes use a same-origin CSRF guard. Login, signup, resend and password responses send `Cache-Control: no-store`.
- Brute-force limits are stored in Postgres: login is limited per identifier and per IP, signup and resend have their own per-address, per-IP and shared budgets.
- Unknown-account login attempts perform the same scrypt work as real accounts, so response timing does not reveal which accounts exist.
- Demo sign-in is disabled unless `DEMO_LOGIN=true`; production does not render the demo account list.
- Production refuses to sign sessions with the public development secret. It uses `SESSION_SECRET`, falls back to the database password, and fails closed if neither exists.

### Recommended follow-up

1. Enable TOTP MFA for admin accounts in Supabase Auth and require it for `/admin`.
2. Turn on Supabase Auth's leaked-password protection and raise the password minimum above 8 characters.
3. Add Vercel Firewall rules that rate-limit `/api/login`, `/api/signup` and `/api/resend-verification` at the edge, and enable Attack Mode during abuse.
4. Add a CAA record that allows only the certificate authorities in use.
5. Move DMARC from `p=none` to `p=quarantine`, then `p=reject`, after reviewing reports.
6. Consider Cloudflare Turnstile or Vercel BotID on signup and login if automated signups become a problem.
