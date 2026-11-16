merge# Admin Dashboard — Audit & Build Plan

> **Audited at:** commit `0c0cf5e` (`main` = `dev`)
> **Method:** every claim below was checked against the source, the live Supabase schema, and the live DB — not taken on trust from the earlier analysis.
> **Reference:** the 12-feature proposal supplied by the other agent. Section 2 lists where that proposal is right, wrong, or incomplete.
> **Effort units:** dev-days for one developer already familiar with this codebase.

---

## 0. TL;DR

> **Phase 0 (Foundation) and Phase 1 (User Management) are shipped** — see §6 for exactly what changed and what is still open.

- The dashboard is **bigger than the other analysis assumed**: 14 tabs and 30 admin actions, not 13 tabs. It missed **Store Monetization** entirely.
- The 5 priority tabs are real gaps. But **6 of them cannot be built safely until 5 foundation changes land first** — otherwise you will build admin screens on top of data that does not exist or cannot be trusted (see §3).
- The most dangerous findings are not missing features, they are **wrong data already on screen**:
  - Store ratings/review counts **never update** — every store shows its seeded 4.5 forever.
  - The "tamper-evident" **Audit Log is a 500-entry JSON blob** in a settings row, and only **13 of 30** admin actions write to it.
  - Vendor payouts and rider COD settlement are **overwritten `settings` keys**, not a ledger — there is no payout history today.
  - The admin GET **loads every row of every table into memory** on each dashboard load.
- Recommended order differs from the proposal. Do **Foundation → User Management → Payments & Ledger → Analytics → Store Quality → Support**, not User → Analytics → Support → Store → Payments. Refund processing (Support) and revenue reporting (Analytics) both need the payment ledger that the proposal puts last.

---

## 1. Verified current state

### 1.1 Navigation — 14 tabs in 3 groups

Source: `src/components/admin/AdminClient.tsx:334` (nav) and `:707-720` (render).

| Group | Tab key | Label | What it actually does today |
|---|---|---|---|
| Operations & Fleet | `overview` | Overview | Counts + revenue tile, quick links. No trends. |
| | `orders` | Order Exceptions | Paginated order table, date filter, status change, OTP override, rider assignment, CSV export. |
| | `verticals` | Vertical Hubs & SLAs | Kitchen prep-delay monitor, housing viewing requests, pharmacy refill assets. |
| | `riders` | Boda Fleet & COD | Add/toggle riders, create rider login, "settle COD" (writes a settings key). |
| | `finance` | Ledger & Payouts | Computed GMV / commission / M-Pesa-vs-COD split, per-store payout queue (status in a settings key). |
| | `monetization` | **Store Monetization** | Per-store plan: markup / commission / subscription / lead-fee / free. **Missed by the earlier analysis.** |
| Trust & Verification | `verify` | Store & House Queue | Approve/reject/reset stores and housing listings. |
| | `pharmacy` | Pharmacy & Rx Desk | Consultation inbox, approve/reject/dispense prescriptions. |
| | `community` | Community & Services | Toggle/delete marketplace listings. |
| | `audit` | Audit Log | Read-only list of the last 500 JSON entries. |
| Storefront & Config | `deals` | Hot Deals | Toggle `isFeatured` on deals. No approval queue (vendors self-approve — see §3). |
| | `catalog` | Zones & Types | Add zones, toggle business types. |
| | `brand` | Brand & Theme | Site settings (name, colours, M-Pesa till, commission). |
| | `homepage` | Homepage Builder | Reorder/toggle sections, add/toggle/delete banners. |

### 1.2 Admin API actions — 30

All in `src/app/api/admin/route.ts` (`POST`, one `switch`), all gated by `requireAdmin()`.

```
saveSettings          bannerAdd       bannerToggle    bannerDelete
sectionToggle         sectionMove     verifyStore     rejectStore
resetStore            verifyHouse     rejectHouse     resetHouse
viewingStatus         storeToggleOpen storePrepMinutes orderStatus
orderOverrideOtp      orderAssignRider consultStatus  listingToggle
listingDelete         riderAdd        riderToggle     riderCreateAccount
riderSettleCod        storePayoutMark storeMonetization dealFeature
typeToggle            zoneAdd
```

Only **13 of 30** call `auditLog()` — the write-side helpers for banners, sections, settings, listings, riders, deals, types, zones and COD/payouts are silent (§3.3).

### 1.3 How the dashboard loads data

`src/app/api/admin/route.ts:60-78` runs one `Promise.all` that selects **every row** of: stores, orders, listings, housing, banners, homepage sections, business types, zones, deals, products, settings, riders, consultations, users, viewing requests, housing photos.

Then:
- date filtering happens **in JavaScript** on the full order array (`:81-92`);
- pagination is an array `.slice()` (`:207-209`);
- only afterwards is the JSON assembled (`:211`).

At today's volume (single-digit orders) this is fine. At 5k orders it is a slow, memory-hungry endpoint, and every analytics chart built on it inherits the problem.

**Already implemented, contrary to the proposal:** CSV export of the date-filtered order book (`:97-125`).

---

## 2. Corrections to the supplied analysis

| Proposal claim | Reality |
|---|---|
| "13 tabs" | **14.** `monetization` exists and is not in the list. |
| "Export capabilities (PDF, date ranges, scheduled)" | **CSV + date range already exist** (`admin/route.ts:97`). Missing: PDF, scheduling. |
| "Audit Log — tamper-evident" (the UI blurb says this) | Stored as one JSON string in `settings.audit_log`, capped at 500, read-modify-write (`route.ts:540-554`). **Not tamper-evident, not queryable, and concurrent admins can lose entries.** |
| "View user's order history" | `orders` **has no `user_id`** (`schema.pg.ts:265-316`). Identity is `customer_phone`. History must match on normalised phone — and shared/duplicate phone numbers make that imperfect. |
| "Reset passwords" | Users can only change a password **while signed in** (`api/password/route.ts:19-53`). There is **no email or SMS provider**, so a reset link cannot be delivered. |
| "Payout history and tracking" | There is no payout table. Status is `settings["payout_status:<storeId>"]` (`route.ts:906`). Each update overwrites the previous one. |
| "M-Pesa reconciliation" | There is **no M-Pesa integration at all**. Checkout is pay-on-delivery; `payment_status` is a free string (`pending`/`paid`) set manually by a vendor. |
| "Store rating/review management" | Reviews have no moderation fields (`store_reviews`, `schema.pg.ts:534`). Worse: **inserting a review never updates `stores.rating` / `review_count`** (`api/store/[slug]/reviews/route.ts:105`). All ratings are frozen seed values. |
| "Bulk user actions" | The API is single-record for everything. Bulk means N sequential requests or a new batch action per endpoint. |

Also worth knowing: **the live `users` table has 9 accounts and all 9 have no password** (seeded/demo only). Any "reset password" or "account recovery" workflow currently applies to zero real users — the first real signups will be the first test.

---

## 3. Structural blockers (fix before, or with, the new tabs)

> **Status: B1–B7 resolved in Phase 0** (migrations 0008–0012, shipped to `dev`).
> B8 is partially resolved — login throttling is done; email/SMS/scheduler still need providers.

### B1 — Orders are not linked to users
`orders` stores `customer_name`, `customer_phone` (`schema.pg.ts:271-272`) and nothing else identifying.
**Impact:** "user's order history", repeat-customer rate, churn, per-customer support context — all need phone matching, which breaks on shared phones and historic formatting.
**Fix:** add `orders.user_id` (nullable, `ON DELETE SET NULL`), backfill by normalised phone, set it going forward at checkout when a session exists. Keep phone as the fallback for guest checkout.

### B2 — No account status, and phone is not unique in the DB
`users` (`schema.pg.ts:106-127`) has no `status`, `banned_reason`, `last_login_at`, `suspended_until`, or `verified_at`. `phone` has **no unique constraint** — uniqueness is only checked in application code (`api/signup/route.ts:65-72`), so a race can create duplicates.
**Impact:** suspend/ban is impossible; "duplicate account detection" (Fraud tab) is genuinely needed; user management cannot show verification or last activity.
**Fix:** `users.status` (`active|suspended|banned|deleted`), `status_reason`, `status_changed_at`, `last_login_at`; unique index on normalised phone; enforce `status` in `getSessionUser` (`src/lib/session.ts:72-80` — it already reads the user row on every request, so the check is one line).

### B3 — Audit log is a JSON blob in `settings`
**Impact:** lost entries after 500, no filtering/pagination, no tamper evidence, race between admins, and 17 of 30 mutations are invisible.
**Fix:** real `admin_audit_log` table (`actor_id`, `actor_name`, `action`, `target_type`, `target_id`, `meta jsonb`, `ip`, `user_agent`, `created_at`, indexed); write from every admin mutation through one helper.

### B4 — Payouts and COD settlement are settings keys
`payout_status:<storeId>` and `settled_cod:<riderId>` (`route.ts:897-910`).
**Impact:** no history, no partial/split payouts, no reconciliation, no date range, no audit.
**Fix:** real `payouts` and `cod_settlements` tables with amount, method, reference, period, status, actor, timestamps.

### B5 — Payments are a single string
`orders.payment_status` free text; `vendor_settlements` tracks platform fees only.
**Impact:** no failed-payment analysis, no STK references, no till reconciliation, no refund linkage.
**Fix:** `order_payments` table (`order_id`, `provider`, `method`, `amount`, `status`, `provider_ref`, `till`, `raw_payload jsonb`, `created_at`) and a `refunds` table.

### B6 — Reviews are unmoderated and ratings are wrong
- No `is_hidden`, `flag_reason`, `moderated_by`, `moderated_at` on `store_reviews` / `product_reviews`.
- No uniqueness on `(store_id, order_id)` / `(product_id, order_id)` → the same customer can post repeatedly.
- `stores.rating` / `review_count` are never recomputed; `products` has no rating columns at all.

**Impact:** store quality tab has nothing trustworthy to manage; search/sort by rating is effectively fake.
**Fix:** moderation columns + unique partial indexes + a `recomputeStoreRating(storeId)` called after insert/hide/delete (and a backfill job). Add rating aggregates to `products` if product-level ranking is wanted.

### B7 — Admin GET is a full-table scan
See §1.3.
**Fix:** split into purpose-built endpoints (`/api/admin/orders`, `/api/admin/users`, `/api/admin/analytics`) with SQL `WHERE`, `LIMIT/OFFSET`, and aggregate queries. Do this once; every new tab uses it.

### B8 — No email, SMS, scheduler, or rate limiting
- Notifications are **in-app only** (`src/lib/notify.ts`).
- No `vercel.json` / cron; no job runner.
- No `middleware.ts`; login has **no throttling** (`api/login/route.ts`).
- `.env.example` already reserves `UPSTASH_REDIS_*`, but nothing is installed.

**Impact:** password reset, email/SMS blasts, alert rules, and brute-force protection all blocked.
**Fix:** pick providers (§4.5). Until then, use WhatsApp deep links (the site already stores a WhatsApp number) and in-app notifications.

---

## 4. Dependency audit

### 4.1 Installed (runtime)

`next 16.2.6`, `react 19.2.6`, `react-dom`, `drizzle-orm 0.45`, `pg 8.20`, `leaflet` + `react-leaflet` (maps), `lucide-react` (icons), `better-sqlite3 13`, `dotenv 17`.

There is **no** charting, PDF, email, SMS, rate-limit, queue, validation, date, or test library.

### 4.2 Stale / unused

| Item | Status | Action |
|---|---|---|
| `better-sqlite3` + `@types/better-sqlite3` | App is Postgres-only (AGENTS.md forbids SQLite). Still imported by two one-off migration scripts: `scripts/migrate-data.mjs`, `scripts/pharmacy-migration.ts`. | Move to `devDependencies`; delete both scripts (and the deps) once the PG migration is signed off. |
| `serverExternalPackages: ["better-sqlite3"]` in `next.config.ts` | Leftover from the SQLite era. | Remove with the dependency. |
| `dotenv` | Not imported by app code; `drizzle.config.ts` parses `.env.local` by hand. | Remove unless a script needs it. |
| `UPSTASH_REDIS_*` in `.env.example` | Reserved, never used. | Keep the placeholder only if rate limiting is scheduled; otherwise remove to avoid confusion. |
| `npm audit` | Could not complete in this environment (network timeout). | Run once in CI/with network; add `npm audit --omit=dev` to CI. |
| Version drift (`npm outdated`) | Only minor/patch lag (`@types/*`, tailwind, better-sqlite3). No forced majors. | Bulk bump dev types opportunistically; do not touch Next/React pins without a test pass. |

### 4.3 Missing per capability

| Capability | Option A (recommended) | Option B | Notes |
|---|---|---|---|
| Charts / trends | **Hand-rolled SVG** (zero deps, matches current design system) | `recharts` (~100 kb) | Only 4–5 chart types are needed; SVG avoids a dependency and SSR issues. |
| PDF reports | **Browser print + `@media print` styles** | `@react-pdf/renderer` / `jspdf` | CSV already exists; print-to-PDF covers "download a report" without new deps. |
| Email | **Resend** (simplest with Next) | AWS SES / Postmark | Needs a verified domain + API key. Blocks reset links and blasts. |
| SMS (KE) | **Africa's Talking** | Twilio | Needs sender ID/shortcode approval. Blocks SMS OTP and blasts. |
| Rate limiting | **`@upstash/ratelimit` + Redis** | Vercel WAF rules | Serverless needs shared state; in-memory counters are per-instance only. |
| Scheduled jobs | **Supabase `pg_cron`** | `vercel.json` crons | Hobby Vercel crons are limited; pg_cron can run SQL-only jobs (rating recompute, COD reminders). |
| Validation | Zod (optional) | Current manual checks | Not urgent; the manual checks are consistent. |
| Tests | **Vitest** | Node test runner | No tests exist. Highest value: checkout transaction, pricing/markup, permissions. |
| File/document storage | **Supabase Storage** | Keep data-URLs in DB | Prescription images are data-URLs today (`consultations.prescription_image`) — fine for demo, not for compliance documents. |
| Payments | **Safaricom Daraja (STK + B2C)** | Stay pay-on-delivery | See §9 — this is the biggest product decision. |

### 4.4 External accounts that must exist before code

1. Safaricom Daraja app (consumer key/secret, passkey, shortcode, callback URL) — for real STK and B2C payouts.
2. Email provider + verified domain.
3. SMS provider + Kenyan sender ID.
4. Upstash Redis (or accept WAF-only rate limiting).
5. (Optional) Supabase Storage bucket for licenses and prescriptions.

Until 1–3 exist, the corresponding admin tabs can only *display* data, not *act*.

---

## 5. Feature gap analysis — the 12 proposals

Legend: **BUILD** = do it; **PARTIAL** = small extension of an existing tab; **DEFER** = needs an external account or low value now.

| # | Proposed tab | Verdict | Hard dependency | Effort |
|---|---|---|---|---|
| 1 | User Management | **BUILD first** | B1, B2, B3 | 4–6 d |
| 2 | Analytics & Reporting | **BUILD** | B7, B1 | 5–8 d |
| 3 | Customer Support & Disputes | **BUILD** | B5 (refunds), B8 (email) | 6–9 d |
| 4 | Store Performance & Quality | **BUILD** | B6, B3 | 4–6 d |
| 5 | Payment & Transactions | **BUILD** | B4, B5, B8 | 6–10 d |
| 6 | Product & Inventory | **BUILD (small)** | B7 | 3–4 d |
| 7 | Notifications & Alerts | **DEFER** | B8 providers | 4–6 d |
| 8 | Rider Performance | **BUILD (small)** | B4 | 3–4 d |
| 9 | Fraud & Security | **DEFER (partial)** | B8 rate limiting | 5–7 d |
| 10 | Marketing & Promotions | **DEFER** | email/SMS + coupons schema | 6–8 d |
| 11 | Compliance & Legal | **DEFER** | Storage + document schema | 5–7 d |
| 12 | System Health | **DO NOT BUILD** | — | use Vercel + Supabase dashboards |

### 5.1 User Management — 4–6 d — **BUILT (Phase 1)**

See §6 for the shipped endpoints, actions and safeguards.

- **List/search/filter users** (role, status, joined date, has-password). New `GET /api/admin/users` with SQL pagination.
- **Detail drawer:** profile, owned stores, rider record, orders (via `user_id` + phone fallback), reviews, consultations, listings, notification count.
- **Edit** name/phone/email (with normalisation + uniqueness), **reset password** (generates a one-time token — needs email; until then show a "set temporary password" action that is audited).
- **Suspend/ban** with reason + duration; enforcement in `getSessionUser` + a clear "account suspended" screen.
- **Role change** with guard rails: cannot demote the last admin; every change audited; role change invalidates the session naturally (role is read from DB per request).
- **Verification status** for vendors/riders (KYC light).
- **Bulk actions:** suspend, verify, export — implement as a batch endpoint, not N calls.
- **Danger zone:** soft-delete, anonymise PII while keeping order history (the current account-delete path hard-deletes; admin needs a safer option).

### 5.2 Analytics & Reporting — 5–8 d

Must be **SQL-side aggregates**, not derived from the full table in JS.

- Revenue over time (day/week/month), AOV, order volume, cancellation rate.
- Store performance: revenue, orders, cancellation %, prep-time vs SLA, rating (after B6).
- Customer metrics: new signups, repeat rate, cohort retention (needs B1).
- Rider metrics: deliveries, average time (`created_at` → delivered `status_log` timestamp), COD outstanding.
- Breakdowns: zone, flow type, payment method, monetisation plan.
- CSV export per report; print-to-PDF layout.
- Charts: 4–5 SVG components (line, bar, stacked bar, donut, sparkline).
- **Guard:** exclude cancelled/rejected orders from GMV (the current finance tab counts all statuses — verify and fix while building this).

### 5.3 Customer Support & Disputes — 6–9 d

New schema: `support_tickets`, `support_messages`, `disputes`, `dispute_attachments`, `refunds`.

- Ticket list + detail, assignment, statuses (`open → assigned → waiting → resolved → closed`), SLA timer.
- Link ticket → order → customer.
- Dispute types (wrong item, damaged, late, not delivered) with evidence uploads.
- Refund workflow: request → approve/reject → payment record → status. **Only possible after B5.**
- Customer messaging: in-app thread + notification; email once B8 exists.
- Bulk assign/close.

### 5.4 Store Performance & Quality — 4–6 d

- Review moderation: hide/restore with reason, flag detection (rating without a delivered order, repeated reviews from one phone), audit trail.
- Recompute + display true ratings (fixes B6; backfill existing reviews).
- Quality signals: cancellation rate, prep-time overruns, `isOpen` abuse (open while no stock), verification/licence expiry.
- Onboarding checklist per store: owner linked, till set, agreement signed, at least 1 product, hours set.
- Leaderboard + bulk enable/disable.
- **Licence/expiry fields** need new columns (`licence_no`, `licence_expires_at`) — belongs in Compliance too; build it once here.

### 5.5 Payment & Transactions — 6–10 d

- `order_payments` + `payouts` + `cod_settlements` tables (B4/B5).
- Transaction list: every payment attempt, status, reference, till, order, store, customer.
- Failure analysis (once Daraja exists): STK timeouts, wrong PIN, insufficient funds.
- Reconciliation: upload/paste an M-Pesa statement → match by reference/amount/date → flag unmatched.
- Commission adjustments with reason + audit; frozen fee per order already exists (`orders.platform_fee`) — keep it.
- Payout runs: select period → compute net → mark paid with reference; export statement.
- Tax/VAT summary (needs a decision on whether prices are VAT-inclusive).
- **Do not** build this on the current settings keys — replace them, do not layer on top.

### 5.6 Product & Inventory — 3–4 d

- Cross-store product list with stock, price, active flag, store filter.
- Out-of-stock + low-stock monitor; bulk restock.
- Price-change monitor (needs a price history table or daily snapshot).
- Category management (store categories exist per store; global categories do not — decide).
- Product moderation flags (`is_flagged`, `flag_reason`) + hide action + audit.

### 5.7 Notifications & Alerts — defer (4–6 d)

- Admin broadcast to segments (role, zone, last order, opt-in).
- In-app works today; email/SMS need §4.4.
- Alert rules ("COD > KES 10,000", "store silent 7 days") need a scheduler (pg_cron) and a delivery channel.
- Templates + delivery log table.
- **Quick win now:** an in-app-only announcement composer using the existing `notifications` table (0.5 d).

### 5.8 Rider Performance — 3–4 d

- Delivery time from `status_log` JSON (currently unindexed; add a `delivered_at` column for query speed).
- Jobs/day, completion rate, COD outstanding, active vs inactive.
- Leaderboard; zone-level delay view.
- “Fatigue” requires shift data that does not exist (`riders` has no shift table) — skip until riders clock in/out.
- Satisfaction needs customer rating of riders — no such table; add only if the product wants it.

### 5.9 Fraud & Security — defer (5–7 d)

- Login throttling + failed-login log (**do the throttling now — see §8**).
- Duplicate accounts by phone/email (needs B2 unique index), device/IP fingerprint (needs request metadata captured at login).
- Blocklist, fraud rules, security event feed.
- Most of this needs telemetry that does not exist yet; build after B8.

### 5.10 Marketing & Promotions — defer (6–8 d)

Coupons/discount codes do not exist in the schema. Needs `coupons`, `coupon_redemptions`, and checkout support (including interaction with the markup/platform-fee freeze). Do not start before Payments is settled.

### 5.11 Compliance & Legal — defer (5–7 d)

- Licence/document records + expiry alerts (partly covered in 5.4).
- Pharmacy PPB fields (pharmacist licence number, premises licence) — add to `stores` or a `store_documents` table.
- Document storage (Supabase Storage), retention rules, audit for compliance checks.
- Tax reporting overlaps with 5.5.

### 5.12 System Health — do not build

Vercel (functions, logs, analytics), Supabase (DB metrics, logs), and uptime monitors already cover this. Re-implementing it in-app adds surface area, not control. If anything is needed, add a read-only status page fed by `/api/health` and provider status APIs.

---

## 6. Recommended sequence (dependency-ordered)

### Phase 0 — Foundation (4–6 d, no new UI) — **SHIPPED**
- [x] `admin_audit_log` table + single write helper; backfill from the settings blob; **all 34 actions logged** (was 13/30)
- [x] `orders.user_id` + backfill by phone; set at checkout when signed in
- [x] `users.status/reason/changed_at/last_login_at`; unique phone index; enforce status in `getSessionUser`
- [x] `order_payments`, `payouts`, `cod_settlements` tables; migrate the settings keys
- [x] Review moderation columns + unique indexes + rating recompute (with backfill)
- [x] Split admin data into paginated/aggregated endpoints — `GET /api/admin/data?resource=…`
- [x] Login rate limiting + failed-login log — `auth_events`, 10/identifier and 40/IP per 15 min
- [x] Remove `better-sqlite3` from `next.config.ts`; dependency moved to devDependencies
- [x] Add Vitest with tests for checkout/markup/permissions — `npm test` (27 tests)

**Why first:** every later tab reads or writes one of these. Doing the tabs first means rebuilding them.

#### What Phase 0 changed on the live site

| Area | Before | After |
|---|---|---|
| Audit log | 500-row JSON blob in `settings`, 13/30 actions | `admin_audit_log` table, 34/34 actions, queryable + paged |
| Orders | no customer link | `orders.user_id`, backfilled by phone, set at checkout |
| Accounts | no way to disable an account | `users.status` enforced on every request (ban = next request) |
| Phone numbers | duplicates possible (`0722…` vs `254722…`) | unique index on the last 9 digits, checked at signup |
| Payments | one string on the order | `order_payments` ledger: pending at checkout → paid on vendor confirm |
| Payouts / COD | `settings` keys overwritten in place | `payouts` + `cod_settlements` tables; COD settled is recomputed server-side, never trusted from the client |
| Ratings | permanent seeded 4.5 | recomputed from visible reviews on every review (45 → 48 on Baraka Shop, etc.) |
| Reviews | unlimited per order | one review per delivered order, enforced in the DB; hidden reviews excluded from listings and ratings |
| Login | unlimited attempts | throttled + every attempt logged in `auth_events` |
| Admin data | one full-table payload | `GET /api/admin/data?resource=orders\|users\|audit\|payments\|reviews\|product-reviews\|riders\|overview` — paged, filtered, counted in SQL |

New admin actions: `userStatus`, `reviewModerate`, `productReviewModerate`, `recomputeRatings`.
No new UI yet — that is Phase 1 onwards.

### Phase 1 — User Management (4–6 d) — **SHIPPED**
Highest day-to-day operational value; unblocks support, fraud, and analytics (cohorts). Build on B1–B3.

New admin tab **“Users & Roles”** (first group in the sidebar), backed by two new endpoints:

| Endpoint | What it does |
|---|---|
| `GET /api/admin/users` | Paged account list. Filters: search (name/email/phone/username), role, status, has-password, verification, joined date. Sorts: newest, oldest, name, last login, most orders. `?export=csv` exports the filtered set. Returns headline counts (active / suspended / banned / deleted / no password / verified / new this week). |
| `GET /api/admin/users/[id]` | One account in full: profile, stores owned, rider record, orders (by `user_id` **and** phone fallback) with spend, store + product reviews, listings, consultations, notification counts, recent sign-in attempts, and every admin action taken on that account. |

Admin actions added (all audited):

| Action | Behaviour |
|---|---|
| `userEdit` | Edit name / email / phone / username. Phone and email are normalised and checked for duplicates on the same key the database index uses. |
| `userRole` | Change role. Refuses to change your own role and refuses to demote the last active admin. |
| `userStatus` | Suspend (optionally for N days) / ban / restore, with a reason. A timed suspension lifts itself when it expires, and the row is corrected so the admin list tells the truth. |
| `userVerify` | KYC light: mark a vendor or rider verified, with who and when. |
| `userPasswordReset` | Hand out a temporary password (there is still no email provider). The password is **never** written to the audit log, the account must change it at next sign-in, and every existing session is revoked. |
| `userAnonymise` | Danger zone, soft delete: strips name / email / phone / DOB, closes the account, **keeps the orders** so the books stay correct. |
| `userDelete` | Danger zone, hard delete. Orders survive (the link is cleared by the foreign key). |
| `userBulk` | One request, not N: suspend / ban / restore / verify a selection (capped at 200, never touches you, never leaves the platform without an active admin). |

Supporting changes:

- **Session versioning** (`users.session_version`) — stamped into the signed cookie and compared on every request. Bumping it signs that account out of every device, so a password reset or a ban actually ends the session instead of leaving it alive until the cookie expires. Changing your own password now also signs out your other devices.
- **A timed suspension expires by itself**, and login honours that (it used to refuse a lapsed suspension).
- Two SQL traps found and fixed while building this, both now covered by tests:
  - a column written inside a `sql` template in the SELECT list renders **unqualified**, so a correlated subquery silently rebound `orders.user_id` to `orders.id` — every account looked like it had one order;
  - a backslash in a JavaScript template literal is eaten by the language, so the non-digit regex was stripping the letter D instead of every non-digit.

### Phase 2 — Vendor Fees, Agreements & Settlements (6–10 d) — **2a SHIPPED (direct-to-vendor)**
Owner decision: **direct-to-vendor** as the start — the customer's money goes straight to the vendor's till, the platform's cut is always calculated and accrued, and vendors owe it under a signed agreement (enforcement ladder: notice → suspend listing → delist, with the ledger and acceptance trail as evidence).

**2a shipped** (migrations 0015–0016, on `dev`):
- `vendor_fee_ledger` (renamed from `vendor_settlements`), `vendor_fee_payments`, `agreement_versions`, `vendor_agreements`; `order_payments` extended with claim/confirmation fields (`pay_to`, `claimed_at`, `verification`, `confirmed_by`, `confirmed_at`); `stores` gains `legal_name`, `registration_number`, `fee_phone`.
- Fee accrual on delivered+paid (`src/lib/fees.ts`), idempotent per order, with the plan/rate snapshot frozen onto the line. Daily ledger per vendor (`GET /api/admin/fees?day=…`) and per-store statements/balances.
- Agreement mechanism: versioned drafts/published versions, SHA-256 hash of the exact text, click-through acceptance with typed name/IP/device/timestamp (`/vendor/agreement`, `POST /api/vendor agreementAccept`). Seeded v1 draft (`0016`) pending legal review.
- Customer checkout/tracking: shows the vendor's till + exact goods amount, "I've paid" M-Pesa code claim (`POST /api/orders/payment-claim`), vendor confirms from their statement (`markPaid` records `vendor_confirmed`). `pay_to` set at order creation.
- Vendor dashboard "Fees & statement" tab (balance, overdue, statement, how-to-pay) + settings for till/legal name; agreement-required banner in the vendor shell.
- Admin "Vendor Fees & Agreements" tab: daily totals, per-vendor balances/arrears, agreement status, per-store statement drawer with record-payment (applied oldest-first), waive/dispute/reinstate, and `agreementVersion` publish action.

**Still to build (2b–2d follow-ups):**
- 2b: vendor-side fee collection rail (Daraja STK push to the vendor / standing order) + retry queue — currently recorded manually by admin.
- 2c: automatic customer→vendor payment verification via aggregator (per-tx cost) — currently manual claim + vendor confirms (free).
- 2d: richer admin enforcement actions (suspend listing on arrears, agreement revocation UI), subscriptions/adjustments as ledger lines, and daily accrual + weekly collection reminders (pg_cron, needs provider).

### Phase 3 — Analytics & Reporting (5–8 d)
Only meaningful once payments and user linkage are truthful. Reuse the Phase 0 aggregate endpoints.

### Phase 4 — Store Performance & Quality (4–6 d)
Depends on real ratings (Phase 0) and audit coverage.

### Phase 5 — Customer Support & Disputes (6–9 d)
Refunds depend on Phase 2; messaging degrades gracefully to in-app until email/SMS exist.

### Phase 6 — Smaller ops tabs (6–8 d)
Product & Inventory (3–4 d) + Rider Performance (3–4 d).

### Defer until accounts/providers exist
Notifications & Alerts, Fraud & Security, Marketing, Compliance. Quick wins that need no provider: in-app announcement composer, COD-outstanding alert tile, duplicate-phone report.

---

## 7. Proposed migrations (sketch, not final SQL)

| # | Migration | Contents |
|---|---|---|
| 0008 | `admin_audit_log` | **applied** — table + indexes; seed from `settings.audit_log`; delete the setting |
| 0009 | `user_status_order_link` | **applied** — `users.status`, `status_reason`, `status_changed_at`, `last_login_at`, `failed_login_count`; unique normalised phone; `orders.user_id` + index + backfill |
| 0010 | `payment_ledger` | **applied** — `order_payments`, `payouts`, `cod_settlements`; migrate `payout_status:*` / `settled_cod:*` keys |
| 0011 | `review_moderation` | **applied** — `is_hidden`, `flag_reason`, `moderated_by`, `moderated_at` on both review tables; unique `(store_id, order_id)` / `(product_id, order_id)`; backfill `stores.rating`/`review_count` |
| 0012 | `auth_events` | **applied** — login telemetry that backs the throttle and the security feed |
| 0013 | `user_management` | **applied** — `users.is_verified` / `verified_at` / `verified_by`, `suspended_until`, `must_change_password`, `anonymised_at`, `deleted_at` + indexes |
| 0014 | `session_version` | **applied** — `users.session_version`, stamped into the signed cookie so a ban or password reset ends every session |
| 0015 | `support_and_disputes` | planned — `support_tickets`, `support_messages`, `disputes`, `dispute_attachments`, `refunds` |
| 0016 | `inventory_and_documents` | planned — product flags + price history; `store_documents` / licence fields; `orders.delivered_at` |

Every migration goes through `supabase db query --linked -f` per AGENTS.md, with a backup taken first.

---

## 8. Bugs to fix regardless of the roadmap

1. ~~**Store ratings never update.**~~ **Fixed** — `recomputeStoreRating()` runs after every review insert and after moderation; the storefront number now matches the reviews underneath it.
2. ~~**Duplicate reviews allowed.**~~ **Fixed** — unique partial indexes on `(store_id, order_id)` / `(product_id, order_id)`; the API returns 409 with a plain message.
3. ~~**Audit coverage is 13/30.**~~ **Fixed** — 34/34 actions write to `admin_audit_log`.
4. ~~**Audit loss under concurrency.**~~ **Fixed** — append-only rows; no read-modify-write.
5. ~~**Payout/COD state is lossy.**~~ **Fixed** — `payouts` and `cod_settlements` tables; COD settlement is recomputed server-side.
6. ~~**No login throttling.**~~ **Fixed** — `auth_events` table, 10 failures per identifier and 40 per IP per 15 minutes.
7. **Deal “approval” is fake.** Vendors insert deals with `isApproved: true` (`api/vendor/route.ts:612`); the admin tab can only toggle featured. Either add an approval queue or delete the field. — *open (Phase 6)*
8. **Admin GET scalability.** Full-table load + JS pagination (§1.3); the CSV export also builds the full array in memory. — *partly fixed: the paged `/api/admin/data` endpoints exist, the old payload stays until the tabs move over*
9. **Finance GMV includes non-delivered orders.** Confirm the intended definition (GMV vs realised revenue) and separate them; currently cancelled/rejected totals can inflate revenue. — *open (Phase 2)*
10. ~~**`better-sqlite3` in `serverExternalPackages`**~~ **Fixed** — removed from `next.config.ts`; the dependency moved to `devDependencies` (only the one-off SQLite migration script uses it).
11. ~~**Phone uniqueness is app-level only**~~ **Fixed** — unique index on the last 9 digits, plus a signup check on the same key.

---

## 9. Decisions needed from the owner

1. ~~**Payments:** integrate Safaricom Daraja STK now, or stay pay-on-delivery?~~ — **decided: direct-to-vendor (Phase 2a shipped).** The customer pays the vendor's till; the vendor confirms from their statement; the platform's cut is always calculated/accrued daily per vendor and owed under a signed agreement (ledger + acceptance trail = enforcement evidence). See `PAYMENT_MODEL.md`. **Still open:** payout cadence / daily-vs-weekly collection of the vendor's fee, fee schedule default (markup/commission/subscription) and whether fixed/switchable, fee disclosure to the customer, lawyer-drafted/published agreement wording, and the upgrade path to custody with batched weekly payouts (needs lawyer + Safaricom regulatory check) or to an aggregator for automatic verification.
2. **Payouts:** M-Pesa B2C automated, or manual bank/M-Pesa with admin marking paid?
3. **Email/SMS:** which providers, and do you have a domain + Kenyan sender ID?
4. **Admin roles:** one admin tier, or RBAC (super-admin / ops / finance / support)? This changes the permissions model in Phase 0 and is expensive to retrofit. — **built as one admin tier** (Phase 1) with guard rails: nobody can change their own role, and the last active admin cannot be demoted or suspended. If you want tiers, this is the moment to say so — the role field and the audit log are already in place.
5. **Data retention / privacy:** how long to keep audit logs, deleted-account PII, and prescription images?
6. **Compliance scope:** do you need document uploads (licences, PPB certificates) or only expiry reminders?
7. ~~**Store ratings:** recompute from real reviews (recommended) or keep seeded ratings as a merchandising choice?~~ — **decided: recompute from real reviews** (done in Phase 0). Stores with no reviews now show no rating instead of the seeded 4.5; say the word if you want the seeded number back as a merchandising default.

---

## Appendix — evidence index

| Topic | Location |
|---|---|
| Nav / tabs | `src/components/admin/AdminClient.tsx:334`, `:707-720` |
| Admin actions | `src/app/api/admin/route.ts:569-1000` |
| Admin data load | `src/app/api/admin/route.ts:60-78`, `:81-92`, `:207-211` |
| CSV export | `src/app/api/admin/route.ts:97-125` |
| Audit log | `src/app/api/admin/route.ts:240-248`, `:540-554` |
| Payout / COD state | `src/app/api/admin/route.ts:897-910` |
| Users schema | `src/db/schema.pg.ts:106-127` |
| Stores schema | `src/db/schema.pg.ts:128-197` |
| Orders schema | `src/db/schema.pg.ts:265-316` |
| Settlements | `src/db/schema.pg.ts:329-339` |
| Reviews | `src/db/schema.pg.ts:534-546`, `:580-596` |
| Notifications | `src/db/schema.pg.ts:618-628`, `src/lib/notify.ts` |
| Review insert (no rating update) | `src/app/api/store/[slug]/reviews/route.ts:105-118` |
| Product review insert | `src/app/api/store/[slug]/product/[id]/reviews/route.ts:109-121` |
| Password change only | `src/app/api/password/route.ts:19-53` |
| Session / ban hook point | `src/lib/session.ts:72-80` |
| Signup uniqueness (app-level) | `src/app/api/signup/route.ts:65-72` |
| Vendor deal auto-approve | `src/app/api/vendor/route.ts:605-613` |
| SQLite leftover | `next.config.ts` (`serverExternalPackages`) |
| Dependencies | `package.json` |
