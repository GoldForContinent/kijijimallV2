# Endpoint Authorization Matrix

> **Purpose (L5.2):** Document who can call each mutating/read-sensitive API endpoint and the key controls in place, to verify authorization coverage.
>
> **Reviewed:** 2026-11-15 (`dev`, commit `5b7225f`)  
> **Scope:** `src/app/api/**/route.ts` (Next.js App Router handlers)
>
> **Legend**
> - **AuthN:** `Public` (no session required) | `Session` (signed-in) | role-gated
> - **AuthZ:** object/ownership/role checks enforced in handler/lib
> - **CSRF:** `rejectCrossSite` on unsafe methods (`POST/PUT/PATCH/DELETE`) per H2 (`src/lib/csrf.ts`); `GET` not guarded by method (read-only)
> - **Rate limit:** `auth_events`/in-handler throttling added in H1.3, M3.x (where noted); not all endpoints are limited
> - **Sensitivity:** `Low` public/non-sensitive, `Med` user data/state, `High` PII/money/order secrets/admin/control

## Global controls (cross-cutting)

| Control | Evidence | Notes |
|---|---|---|
| Signed session cookie, server-verified, inactivity + revocation/versioning | `src/lib/session.ts`, `src/app/api/session/route.ts`, `src/components/SessionGuard.tsx` | Admin 10m inactivity; non-admin remembered 7d sliding / not-remembered 30m (per current policy) |
| CSRF/origin guard for unsafe methods | `src/lib/csrf.ts`, applied across mutating routes (H2.1–H2.4) | Blocks cross-site/cross-origin unsafe requests; same-origin allowed |
| Security headers + baseline CSP | `next.config.ts` (M1.1–M1.2) | Verify on preview/prod for breakage/tuning |
| DB TLS verification enabled by default | `src/db/index.ts` (M2.1) | Opt-out `DB_SSL_REJECT_UNAUTHORIZED=false` for troubleshooting only |
| Dependency audit in CI | `.github/workflows/security-audit.yml` (L4.3) | `npm audit --audit-level=high` on PR/push/schedule |

## Endpoint matrix

### Auth, session, and account

| Endpoint | Methods | AuthN | AuthZ / Access | CSRF (unsafe) | Rate limit | Sensitivity | Notes |
|---|---|---|---|---|---|---|---|
| `/api/login` | `POST` | Public (credentials/demo) | Authenticates user; `action=logout` clears cookie; demo-login restricted/disabled by policy as implemented | Yes | Yes (login throttling + `auth_events`) | High | Credential entry point; generic failures/throttling reduce enumeration/bruteforce |
| `/api/signup` | `POST`, `GET` | Public | Creates customer/business account (POST); `GET` returns active business types/zones data for wizard (public catalog) | `POST` Yes | `POST` Yes (M3.1, IP/identifier) | High / Low | Conflict responses generalized (L2.1); `GET` non-sensitive |
| `/api/session` | `GET` | Session (401 if none) | Returns current session status and slides inactivity cookie; validates session/version/block/inactivity server-side | n/a (GET) | Yes (M3.2, IP touch limit) | Med | Mutates session cookie (refresh) but read-oriented endpoint |
| `/api/password` | `POST`, `DELETE` | Session | `POST`: change own password (verifies current); bumps session version (revokes other sessions) and preserves remember/inactivity on current device (L1.1). `DELETE`: delete own account + owned data per implementation (confirmation required) | Yes | Yes (M3.2, per-user/IP attempts) | High | Authz is “self” via session |
| `/api/profile` | `GET`, `PATCH` | Session | Read/update own profile; uniqueness/validation checks in handler | `PATCH` Yes | No specific (general origin/headers apply) | Med/High (PII) | Self-scoped to `session user` |
| `/api/health` | `GET` | Public | DB liveness check (`select 1`) | n/a | No | Low | Operational; avoid exposing details |

### Admin

| Endpoint | Methods | AuthN | AuthZ / Access | CSRF (unsafe) | Rate limit | Sensitivity | Notes |
|---|---|---|---|---|---|---|---|
| `/api/admin` | `GET`, `POST` | Admin | `requireAdmin()`; large action dispatcher for admin mutations (users/orders/fees/agreements/content/settings/etc.), audited via `adminAuditLog` in actions | `POST` Yes (H2.2) | No general admin throttle (future hardening) | High | Primary admin control plane; audit logging on mutating actions |
| `/api/admin/data` | `GET` | Admin | `requireAdmin()`; paged/filtered admin data reads | n/a | No | High | Read-only admin data |
| `/api/admin/fees` | `GET` | Admin | `requireAdmin()`; vendor fee ledger/statement/agreement views | n/a | No | High | Financial/admin data |
| `/api/admin/users` | `GET` | Admin | `requireAdmin()`; paged/searched user management list | n/a | No | High | PII/admin data |
| `/api/admin/users/[id]` | `GET` | Admin | `requireAdmin()`; detailed account view (profile, orders, stores, reviews, auth events, etc.) | n/a | No | High | Sensitive PII/activity |

### Orders, payments, and tracking

| Endpoint | Methods | AuthN | AuthZ / Access | CSRF (unsafe) | Rate limit | Sensitivity | Notes |
|---|---|---|---|---|---|---|---|
| `/api/orders` | `GET`, `POST` | `GET`: Session; `POST`: Public (guest checkout allowed) | `GET`: own orders by account phone (admin can query arbitrary phone); `POST`: creates order with server-side price/stock/fee verification and opens pending payment record | `POST` Yes | `POST` Yes (M3.3, IP/phone) | High | Money/order creation; delivery code not returned in create response |
| `/api/orders/[id]` | `GET`, `POST` | Session/token-dependent | `GET`: `canSeeOrder` (public token, admin, owner phone, assigned rider) — private details gated; `POST`: customer cancellation action with ownership/state checks as implemented | `POST` Yes | No specific endpoint throttle (global CSRF/origin) | High | Object-level access enforced |
| `/api/orders/payment-claim` | `POST` | Token/session-dependent | `canSeeOrder` required to claim; records/updates payment claim (`providerRef`, claimed/verification state) | Yes | Yes (M3.3, IP/order) | High | Direct-to-vendor manual claim flow (not proof of funds) |
| `/api/order/[id]/track` | `GET` | Token/session-dependent (public tracking link supported) | `canSeeOrder` required; returns tracking/order/payment/rider/location info for authorized viewer | n/a | No | High | Exposes delivery code/payment/till and rider location to authorized parties only |

### Vendor and store management

| Endpoint | Methods | AuthN | AuthZ / Access | CSRF (unsafe) | Rate limit | Sensitivity | Notes |
|---|---|---|---|---|---|---|---|
| `/api/vendor` | `GET`, `POST` | Session (vendor/admin as applicable) | `myStore`/ownership resolution; vendor operates own store, admin can inspect by design; rejects customers; POST action dispatcher for catalog/orders/pricing/agreements/settings/etc. | `POST` Yes | `POST` Yes (M3.3, user/IP general) | High | Store operations, fees/agreements, order/payment handling |
| `/api/vendor/agreement` | `GET` | Session (non-customer vendor context) | Returns current agreement text/status for vendor; requires signed-in non-customer account | n/a | No | Med/High | Agreement/legal content and acceptance status |
| `/api/store/[slug]/announcements` | `GET`, `POST`, `DELETE` | `GET`: Public; mutations: Session (owner/admin) | `GET`: active announcements for store; mutations require resolved store owner/admin | Yes (mutations) | No specific | Low/Med | Storefront content management |
| `/api/store/[slug]/hours` | `GET`, `PUT` | `GET`: Public; `PUT`: Session (owner/admin) | Owner/admin updates store hours | `PUT` Yes | No specific | Low/Med | Operational settings |
| `/api/store/[slug]/photos` | `GET`, `POST`, `DELETE` | `GET`: Public; mutations: Session (owner/admin) | Owner/admin manages store photos | Yes (mutations) | No specific | Low/Med | Content/media management |
| `/api/store/[slug]/reviews` | `GET`, `POST` | `GET`: Public; `POST`: Session | `GET`: visible store reviews; `POST`: signed-in non-vendor/non-admin reviewer, with verified-purchase rule for applicable flows and store/rating recompute | `POST` Yes | No specific | Med | User-generated content; anti-abuse relies on auth/flow rules + CSRF |
| `/api/store/[slug]/product/[id]/reviews` | `GET`, `POST` | `GET`: Public; `POST`: Session (per handler rules) | Product review read/write with store/product scoping and handler validation | `POST` Yes | No specific | Med | User-generated content |

### Rider

| Endpoint | Methods | AuthN | AuthZ / Access | CSRF (unsafe) | Rate limit | Sensitivity | Notes |
|---|---|---|---|---|---|---|---|
| `/api/rider` | `GET`, `POST` | Session (rider; admin only in explicit rider view) | `myRider`: rider-role by linked profile (with legacy phone-link fallback for rider accounts); admins require rider view mode and admin rider mutations are audited (`adminAuditLog` `riderAssume`, L3.1). POST actions enforce ownership/state (e.g. assigned rider, zone/job state, OTP delivery rules) | `POST` Yes | Yes (H1.3 OTP throttle/log; M3.3 general mutation throttle) | High | Delivery operations, OTP handoff, location/status updates |

### Customer resources (self-scoped)

| Endpoint | Methods | AuthN | AuthZ / Access | CSRF (unsafe) | Rate limit | Sensitivity | Notes |
|---|---|---|---|---|---|---|---|
| `/api/addresses` | `GET`, `POST` | Session | CRUD/list scoped to `session user.id` | `POST` Yes | No specific | Med/High (PII/address) | Self-scoped |
| `/api/addresses/[id]` | `PATCH`, `DELETE` | Session | Ownership check against `user.id` for target address | Yes | No specific | Med/High | Self-scoped |
| `/api/notifications` | `GET`, `PATCH`, `DELETE` | Session | Scoped to `user.id` (read/mark read/delete) | Yes (mutations) | No specific | Med | Self-scoped |
| `/api/wishlist` | `GET`, `PUT` | Session-tolerant (guest no-op/sync behavior) | Signed-in users sync server copy scoped to user; guests handled as non-error/no-op per design | `PUT` Yes | No specific | Low/Med | Server copy only for signed-in users |
| `/api/wishlist/share` | `POST`, `GET`, `DELETE` | Mixed | `POST`/`DELETE` require session and operate on user’s shares/snapshot; `GET` lists shares for signed-in user (per implementation) | Yes (mutations) | No specific | Med | Shares expose snapshot via tokenized link; treat token as capability |
| `/api/wishlist/status` | `POST` | Public (status resolution) | Resolves live availability/price for submitted items (read-like, but POST) | Yes | No specific | Low | No account data mutation; avoid heavy abuse |
| `/api/my-posts` | `GET` | Session | Lists listings owned by `session user.id` | n/a | No | Med | Self-scoped |
| `/api/my-posts/[id]` | `PATCH`, `DELETE` | Session | Ownership check (`sellerUserId === user.id`) for update/delete | Yes | No specific | Med | Self-scoped |

### Housing, landlord, listings, pharmacy (public + role flows)

| Endpoint | Methods | AuthN | AuthZ / Access | CSRF (unsafe) | Rate limit | Sensitivity | Notes |
|---|---|---|---|---|---|---|---|
| `/api/housing` | `POST` | Public | Creates pending housing listing; returns manage token once (capability for later photo/manage flow) | Yes | Yes (M3.4, IP) | Med/High | Spam/abuse-prone; token issuance by design |
| `/api/housing/[id]/photos` | `PUT` | Token or admin (per handler) | Replaces photo tour; authorized by manage token or admin session as implemented | Yes | No specific | Med | Capability token is sensitive |
| `/api/housing/[id]/viewing` | `POST` | Public | Creates viewing request for listing | Yes | Yes (M3.4, IP) | Med (PII) | Public submission |
| `/api/landlord/properties` | `GET` | Session (landlord role) | Lists properties for signed-in landlord (`landlordUserId`) | n/a | No | Med/High | Role + ownership scoped |
| `/api/listings` | `GET`, `POST` | `GET`: Public; `POST`: Public/session-tolerant | `GET`: paged active listings feed; `POST`: creates marketplace listing (captures user if signed in) | `POST` Yes | `POST` Yes (M3.4, IP) | Med | Public submission endpoint |
| `/api/pharmacy` | `POST`, `GET` | `POST`: Public/session-tolerant; `GET`: ref-based lookup | `POST`: creates consultation/prescription request for store; `GET`: returns consultation status/details by `ref` (+ store check when provided) | `POST` Yes | `POST` Yes (M3.4, IP) | Med/High (health/PII) | `GET` access relies on possession of reference (capability-like); avoid leaking refs |

## Coverage verification notes

- **CSRF/origin:** all inventoried unsafe handlers are guarded with `rejectCrossSite` (H2.1–H2.4), except `GET` endpoints by design.
- **Admin access:** admin APIs consistently require admin session (`requireAdmin` / role checks).
- **Order privacy:** `canSeeOrder` enforces token/admin/owner-phone/assigned-rider access for private order details (`/api/orders/[id]` GET, `/api/order/[id]/track`, `/api/orders/payment-claim`).
- **Vendor/rider:** vendor operations resolve to owned/authorized store context; rider operations require rider context and enforce assignment/state/zone rules (admin rider use requires explicit rider view and is audited on mutations).
- **Self-scoped resources:** addresses, notifications, wishlist (server copy), profile, and my-posts are filtered/checked by session user ownership.
- **Rate limiting:** implemented for login, signup, password/session, OTP delivery verification, orders/payment claims, general vendor/rider mutations, and key public submissions; other endpoints rely on CSRF/authz/validation and may need future throttling based on abuse patterns.

## Residual gaps / follow-ups

- Add route/DB integration tests for critical authz boundaries (admin mutations, vendor/rider ownership, order access/payment flows) and OTP lock/throttle behavior (see L5.1 scope note).
- Review public/capability-style reads (`/api/pharmacy?ref=...`, share tokens, manage tokens) for enumeration/guessing resistance and logging/expiry where appropriate.
- Consider throttling additional content-mutation endpoints (reviews, store announcements/photos/hours) if abuse observed.
- Re-verify matrix after each API/authz change (keep this file updated as part of security reviews).
