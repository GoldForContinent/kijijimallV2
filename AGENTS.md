# PataKaribu - Architecture & Module Boundaries

> **Brand:** PataKaribu (one word). The old KijijiMall name was retired; live
> Vercel hostnames still use the legacy `kijijimall-v2` slug until a custom
> domain is connected. See `docs/AGENTS.md`.

## 📁 Project Structure Overview

```
patakaribu/
├── src/
│   ├── app/                    # Next.js 13+ app router
│   ├── components/             # React UI components
│   │   ├── admin/              # Admin panel interfaces
│   │   ├── account/            # Account-related panels
│   │   ├── header/             # Header navigation
│   │   ├── rider/              # Rider client & related
│   │   ├── theme/              # Theme toggle & offline banner
│   │   └── vendor/             # Vendor dashboard components
│   ├── db/                     # Database schema & migrations
│   │   ├── schema/             # Domain schema modules
│   │   │   ├── shared.ts       # Shared types & utilities
│   │   │   ├── core.ts         # Core entities (zones, users, stores, business_types)
│   │   │   ├── commerce.ts     # Orders, payments, vendor ledger
│   │   │   ├── marketplace_housing.ts  # Listings, housing, services
│   │   │   ├── content_admin.ts  # Admin content, moderation
│   │   │   ├── counties.ts     # 47 Kenyan counties (NEW)
│   │   │   └── zones.ts        # Re-export shim (canonical zones table is in core.ts)
│   │   └── schema.pg.ts        # Re-export entrypoint
│   │
│   ├── lib/                    # Utilities, APIs, validations
│   │   ├── catalogue.ts        # Catalogue entrypoint
│   │   ├── catalogue-data/     # Split catalogue modules
│   │   │   ├── types.ts
│   │   │   ├── groups.ts
│   │   │   ├── entries.ts
│   │   │   └── derived.ts
│   │   ├── auth-core/          # Shared auth helpers
│   │   │   ├── redirect.ts     # App-local post-auth redirect guard
│   │   │   └── origin.ts       # Canonical origin for auth links
│   │   ├── deal-rotation.ts    # Fair 10-minute homepage deal shuffle
│   │   ├── storePayment.ts     # Shared vendor-direct payment detail formatter
│   │   ├── apiContracts.ts     # Admin types (AdminOrder, etc.)
│   │   ├── payments/           # Payment processing
│   │   │   ├── fees.ts         # Unified FeeTerms re-export
│   │   │   └── payments-domain.ts  # Re-exports only
│   │   ├── validations.ts      # Zod validation schemas
│   │   └── supabaseCa.ts       # Supabase pooler CA certs
│   │
│   └── lib/payments-core/      # Pricing & fee calculation
│
├── drizzle/                    # DB migration files
│   └── 0001_counties.sql       # Counties migration
├── next.config.ts              # Next.js config (CSP, postcss)
├── package.json                # Dependencies & scripts
└── drizzle.config.ts           # Drizzle ORM config
```

---

## 🗂️ Schema Domain Split (C1.1)

The database schema was split from a monolithic `schema.pg.ts` into **5 domain modules** with a stable re-export entrypoint:

| Module | Purpose | Key Tables |
|--------|---------|------------|
| `shared.ts` | Shared types, OrderItem, StatusEntry, FLOW_TYPES, BUSINESS_GROUPS | Types used across modules |
| `core.ts` | Core entities: zones, users, business_types, stores | zones, users, business_types, stores |
| `commerce.ts` | Orders, vendor payments, platform fees | orders, vendor_fee_ledger, vendor_fee_payments, payouts, cod_settlements |
| `marketplace_housing.ts` | Listings, housing services | listings, housing, housing_photos, service_photos |
| `content_admin.ts` | Admin content, moderation | agreements, audit_log, settings, etc. |
| `counties.ts` *(NEW)* | 47 official Kenyan counties | counties |
| `zones.ts` *(NEW)* | Re-export shim; county-linked zones table lives in core.ts | zones |

**Entrypoint:** `src/db/schema.pg.ts` re-exports all modules for backward compatibility.

---

## 📦 Catalogue Split (C1.2)

The catalogue was split from a single file into **4 specialized modules** with a stable entrypoint:

| Module | Purpose |
|--------|---------|
| `src/lib/catalogue.ts` | Entrypoint - re-exports all modules |
| `src/lib/catalogue-data/types.ts` | Type definitions & interfaces |
| `src/lib/catalogue-data/groups.ts` | Business groups & categories |
| `src/lib/catalogue-data/entries.ts` | Individual entries/items |
| `src/lib/catalogue-data/derived.ts` | Derived/computed data |

**Verification:** 6/6 characterization mapper tests pass.

---

## 💳 Payment/Fee Domain (Context Unchanged)

Payment flow remains: **customer pays vendor directly**; platform fee accrual/remittance flows under agreement/ledger. Key files:

- `src/lib/payments-core/fees.ts` - Unified `FeeTerms` re-export from `pricing`
- `src/lib/payments-domain.ts` - Re-exports only
- Agreement model: vendor agreements tracked in `vendor_agreements` table
- Ledger: `vendor_fee_ledger` tracks platform fees per order

**Note:** Account-only checkout with private `public_token` order links; password sign-in after email-verified signup; OTP is not used for login and pay on delivery stays opt-in.

### Vendor-direct checkout (0024)

- `src/lib/storePayment.ts` formats each store's till, paybill, or bank details for checkout, tracking, and vendor settings.
- Checkout is account-only: unauthenticated shoppers are sent to login with a return path, and `POST /api/orders` rejects orders without a session user.
- Checkout collects the customer's full name, phone, address, and payment confirmation code, then shows a review modal before the order is sent.
- `orders.payment_reference` and `orderPayments.provider_ref` carry the code to the vendor; `accept` is blocked until the vendor confirms payment unless the order is genuinely pay on delivery.
- Pay on delivery is controlled by `settings.pay_on_delivery_enabled` and stays off by default.
- Vendor payment details live on `stores` (`payment_provider`, `paybill_number`, `payment_account_number`, `payment_bank_name`, `payment_account_name`, `payment_instructions`); migration `0024_vendor_direct_payment.sql` adds them and the order reference column.

## ✉️ Email verification (Resend SMTP)

- Signup uses `supabase.auth.signUp({ emailRedirectTo })`; confirmation is required and there is no immediate session or legacy verification bypass.
- `/auth/callback` exchanges the confirmation code for a Supabase session and returns to a safe app-local `next` path, including checkout.
- `/api/resend-verification` resends the confirmation email with per-address, per-IP and shared hourly caps.
- `src/lib/auth-core/redirect.ts` rejects external redirect targets; `src/lib/auth-core/origin.ts` prefers `NEXT_PUBLIC_SITE_URL` so links stay on `patakaribu.co.ke`.
- Supabase Auth SMTP uses Resend with sender `PataKaribu <no-reply@patakaribu.co.ke>`. Credentials stay in Supabase and ignored `.env.local`, never in the repo.
- Verification email is throttled in-app: 3 resends/email/hour, 5 resend requests/IP/hour, 10 signups/IP/hour, and a shared 30/hour, 80/day send budget across signup and resend. Both endpoints have a same-origin CSRF guard; counters live in `auth_events`.
- Vercel Production has `patakaribu.co.ke` as the production domain, `www.patakaribu.co.ke` as a 308 redirect, and `NEXT_PUBLIC_SITE_URL=https://patakaribu.co.ke`.
- See `EMAIL_SETUP.md` for verified DNS records, Resend/Supabase setup and the email abuse limits.

---

## 🔐 Admin MFA and password reset

- Admins enrol TOTP from **Account → Security**; factors live in Supabase Auth and only hashed single-use recovery codes are stored in `mfa_recovery_codes` (`0026_mfa_recovery_codes.sql`).
- A linked admin with a verified factor does not count as signed in at AAL1. `/api/login` returns a code challenge, `getSessionUser` refuses AAL1 admin sessions, and `/api/mfa` handles enrol, verify, recovery codes and disable.
- Recovery-code sign-in removes the factor and sends the admin back to Security to enrol again.
- `/forgot-password` + `/api/forgot-password` send a Supabase recovery email with the same answer for every address and `auth_events` throttling.
- Recovery links arrive either as a PKCE `code` through `/auth/callback` or as implicit-flow tokens through `/auth/recovery`; `/reset-password` sets the new password, links legacy accounts and clears the old scrypt hash.
- Reset and MFA routes are `no-store`, `noindex` and covered by the same-origin CSRF guard. See `SECURITY_AUDIT.md`.

---

## 🗄️ Database SSL/CA Verification (C2.2)

**Issue:** TLS certificate verification for Supabase pooler connection.

**Fix:** Added `SUPABASE_POOLER_CA` to `ssl.ca` array in `src/db/supabaseCa.ts`.

```typescript
// src/db/supabaseCa.ts
export const SUPABASE_POOLER_CA = [
  "-----BEGIN CERTIFICATE-----\nMIIDXTCCAkWg...\n-----END CERTIFICATE-----",
];

// In database connection config
ssl: {
  ca: [SUPABASE_POOLER_CA],
  rejectUnauthorized: true,  // Default - verification passes with bundled CA
},
```

**No downgrade needed** - bundled CA cert enables verification at default settings.

---

## 🎨 CSS & Security (C2.2)

| Change | File | Description |
|--------|------|-------------|
| PostCSS bump | `package.json` | `8.5.33` (was older) |
| CSP hash removal | `next.config.ts` | Removed `script-src sha256-…` token |
| PostCSS security | `package.json` | Addressed security audit findings |

---

## 📡 Rider `use client` Fix (C2.3)

**Issue:** `RiderClient.tsx` had incorrect `use client"` syntax.

**Fix:** Changed `use client";` → `"use client";` (quotes in correct positions).

**File:** `src/components/rider/RiderClient.tsx`

---

## 📦 Dependency Management (C2.2)

| Dependency | Action | File |
|------------|--------|------|
| `better-sqlite3` devDep | Removed (no `src/` references) | `package.json` |
| `patakaribu.db` references | Confirmed none in `src/` | Verified |
| SQLite migration scripts | Deleted | `migrate-data.mjs`, `pharmacy-migration.ts`, `storage-policies.sql` |

---

## 🏷️ Business types (single source of truth)

- `business_types` in the DB is the runtime source for signup, the homepage and the Stores filter. `src/lib/business-types.ts` (`getActiveBusinessTypes`, `buildBusinessGroupCounts`) is the shared loader so a new type appears everywhere at once.
- `src/components/business/BusinessTypeBrowser.tsx` has two layouts over the same rows: `home` (the compact editorial group row, linking each group into stores, marketplace, services or housing) and `stores` (the filter grid: All stores plus the seven busiest trades, with **Show all N types** expanding into grouped Shop / Food & drink / Repeat delivery / Pharmacy blocks). `src/components/store/StoreCard.tsx` is the shared store preview.
- `src/lib/business-groups.ts` holds the DB-free `STOREFRONT_GROUPS` / `isStorefrontGroup` helpers so client components can filter storefront trades without importing server-only DB code.
- Admins manage rows in **Storefront & Config → Catalogue** with name, slug, icon, group, flow contract, blurb, order, active flag and starter categories (`typeAdd`, `typeUpdate`, `typeToggle`).
- Icons are stable keys in `src/lib/business-type-icons.ts` rendered through `src/components/BizIcon.tsx`. Add a new key when needed; never rename an existing key.
- `src/lib/catalogue-data/` stays as seed/fallback data only. Signup validates the chosen slug against active `business_types` rows; it never uses the static catalogue as an allowlist.

---

## 🧭 Discovery Pages & Navigation (C4.1)

- `/stores` — dedicated zone-aware store directory; `Stores` nav no longer anchors the homepage.
- `/deals` — full hot-deals page **grouped by store**. Each group shows its best deals (max 4), a store header, and a **Shop more** link to that store's full hot-deals list. No top filter chips.
- `/store/[slug]#hot-deals` — every store now exposes its complete active hot-deal catalogue, not just the 4-card teaser shown on `/deals`.
- Homepage hot-deals section shows one standout deal from **three different stores**, reshuffled every **10 minutes** via a stable `km_visitor` cookie so different shoppers see different stores and every store gets a turn.
- Admin can slow a non-compliant store's rotation traffic via **Deals → Fair Deal Rotation** (`stores.deal_weight`, 100/40/paused); this never affects the store directory or search.
- `/services` — redirects into the admin-managed Marketplace Services category; `/services/[id]` detail pages keep working.
- Shared deal card lives in `src/components/deals/DealCard.tsx`; server deal query in `src/lib/deals.ts`; fair-shuffle logic in `src/lib/deal-rotation.ts`.
- `settings.nav` updated via `supabase/migrations/0021_update_nav.sql`; defaults, seed and Footer links aligned.
- Mobile bottom bar: Home, Stores, Marketplace, Orders, Account. Cart stays top-right; Deals is a top header shortcut.

---

## 🛰️ Live delivery tracking

- Order path is `placed → accepted → preparing → ready → on_the_way → delivered`. A vendor can hand an order straight to a rider at **ready**, or leave it in the rider pool (`riderId` null) for the zone's riders to claim.
- A vendor cannot mark an order **picked up / on the way** until a rider is assigned. All four vendor queues (`PackQueue`, `PharmacyDashboard`, `ReorderDashboard`, `KitchenRail`) hide the pickup button and show a "waiting for a rider" note instead.
- Checkout captures the drop-off pin with **Use my current location** (`navigator.geolocation`), previews it on the shared map and validates the pair in the browser and again in `src/lib/orders/checkout.ts`. Bad or half-entered coordinates are dropped, never stored.
- Riders share GPS from `/rider`. The preference is saved in `localStorage` (`km_rider_share`) and restored on load; `shareLocation` posts every ~8s while on duty, and the UI shows GPS errors, the last-sent time, and a banner when a delivery is running with sharing off.
- `src/components/maps/LiveMap.tsx` is the one Leaflet map (OSM tiles with attribution, inline SVG markers, rider→drop-off line, recenter). It stops auto-panning once the user drags, and it renders an empty-state overlay when no coordinates exist yet.
- The customer tracker (`src/components/OrderTracker.tsx`) is mounted by `OrderTimeline` as soon as `rider` is set on `ready`/`on_the_way`/`delivered`, so polling picks it up without a reload. It polls `/api/order/[id]/track?t=` every 5s, warns when the rider's last pin is over 2 minutes old, and shows distance, ETA, call-rider and the delivery code.
- Rider job cards show the same map for active trips plus Call / WhatsApp / Google Maps navigation, a COD collection banner, and a large 6-digit code input for delivery confirmation.
- Status changes write in-app notifications through `src/lib/notify.ts` for the customer and the assigned rider, so they hear about progress even with the tracking page closed.

---

## 🎨 Shared page hero & category icons

- `src/components/PageHero.tsx` renders the ink hero (orange/green radial wash + `hero-grain` texture) reused by Stores, Deals, Housing, Marketplace, Orders, Account, search, catalogue and county/zone pages. The homepage stays the design reference: paper grain on `body::before`, cream surfaces, ink bands and the `font-display` heading voice.
- `src/lib/category-icons.ts` is the single icon registry: admin-selectable keys mapped to Lucide icons, `resolveCategoryIcon()` for rendering and `suggestCategoryIcon()` for new or unset categories.
- `src/components/marketplace/CategoryGrid.tsx` shows every main category at once in a wrapped icon grid (no horizontal scroller), and is reused for subcategory pages plus `CategoryIcon` in the admin tree and picker.
- Admins choose a category icon in **Storefront & Config → Marketplace Categories**; the icon field auto-suggests while typing a new name. Migration `supabase/migrations/0027_marketplace_category_icons.sql` backfills the 48 seeded categories, and an unset icon falls back to the tag icon so a category is never blank.

---

## 🧱 Marketplace Taxonomy & Trending

- `marketplace_categories` is an admin-managed, arbitrary-depth tree. Slugs are globally unique; each category has a `kind` (`item` or `service`), order, active flag, icon, description and attribute list.
- `listings` now carries `categoryId`, admin-controlled `boosted` / `boostExpiresAt`, denormalised `likeCount`, `viewCount` and category-specific `attributes` (`0025_marketplace_taxonomy.sql`).
- `/marketplace` starts with main categories and Trending Posts ordered by live boost, likes, then newest. A dead boost is ignored.
- `/marketplace/category/[...slug]` resolves any depth: parent categories show their subcategories first; leaf categories show compact listings with search, price range, attributes and sort.
- Refinement controls sit in one horizontally scrollable pill rail on small screens, so the filter area stays one row instead of a long vertical stack.
- Admin path: **Storefront & Config → Marketplace Categories** for the tree, and **Community & Services → Boost** for listing promotion.
- All post forms read `/api/marketplace/categories` instead of hardcoded lists; only leaf categories accept posts.
- The shared post form (`src/components/community/Community.tsx`) accepts up to **5 real photos** from the seller's device, resizes each to JPEG in the browser, and submits data URLs. `src/lib/listings.ts` validates every photo, caps the total payload and uploads to the public `product-images` Supabase bucket. The first photo becomes `listings.image` (the card cover); the rest are written to `listing_photos` and shown in the detail-page `PhotoGallery`. Only public URLs are stored. The old bundled stock-photo picker is gone.
- `PhotoGallery` shows the active photo large with a thumbnail rail underneath; tapping a thumbnail swaps the main image, and tapping the main image opens the keyboard-navigable lightbox. Housing, services, products and marketplace listings all share it.
- Wishlist saves increment/decrement `listings.likeCount`, so liked posts rise in trending order.
- Core helpers live in `src/lib/marketplace-taxonomy-core.ts`; server loading in `src/lib/marketplace-taxonomy.ts`; compact UI in `src/components/marketplace/`.

---

## 🔐 Security Audit (CI)

- `.github/workflows/security-audit.yml` gates on **production dependencies only**: `npm audit --omit=dev --audit-level=high`.
- Production audit is clean (0 vulnerabilities).
- Dev-only advisories (currently the `picomatch` ReDoS chain via `vitest`/`vite`/`typescript-eslint`) are reported non-blocking and documented in `SECURITY_AUDIT.md`.
- Local checks: `npm run audit:prod` (blocking, mirrors CI) and `npm run audit:dev` (report-only).
- Why: `picomatch` has no patched release through 4.0.7, and `npm audit fix --force` would break the test runner without removing the upstream root cause.
- `cross-spawn` is pinned past the Windows command-injection advisory through `overrides`; `zod` is now a direct dependency and the unused `better-sqlite3` dev dependency was removed.

### Privacy, image validation and cookie hardening

- `/privacy` is a real policy page linked from both footers and the sitemap. It documents data uses, recipients, retention, security and ODPC rights.
- `src/lib/imageValidation.ts` is the shared validator for stored images: link images must be site-local paths or HTTPS URLs on approved Supabase/Unsplash hosts; data URLs must be real PNG/JPEG/WebP. Prescription photos are capped at 700 KB decoded and marketplace posts at 1.5 MB. It is used by listings, housing photos, store photos, admin banners and pharmacy uploads.
- `src/lib/supabase/storage.ts` is the server-only upload helper for marketplace posts. It writes validated bytes to the public `product-images` bucket under a dated UUID path and returns the public URL; a failed listing insert removes the just-uploaded object.
- Pharmacy health data has a bounded life: `src/lib/consultations/policy.ts` sets 30 days for prescription images/symptom notes and 365 days for completed, unlinked consultation records. `src/lib/consultations/retention.ts` sweeps on 2% of pharmacy requests and `npm run db:prune:consultations` runs the same policy as a scheduled SQL job.
- `src/lib/supabase/cookieFlags.ts` forces Supabase `sb-*-auth-token` cookies to `HttpOnly`, `Secure` in production and `SameSite=Lax` in middleware and server clients. `next.config.ts` adds `script-src-attr 'none'` and `Cross-Origin-Resource-Policy: same-origin` without introducing a CSP hash/nonce (which previously caused blank pages).
- `src/components/Header.tsx` hides desktop and mobile search on `/login`, `/signup`, `/forgot-password`, `/reset-password` and `/auth/*`, so the focused auth task no longer shows a search bar at the top on mobile.

---

## 🛠️ Lint/Type Fixes (C2.3 - 14/18 resolved)

**Resolved in touched files:**
- Header.tsx
- OfflineBanner.tsx
- ThemeToggle.tsx
- AccountClient.tsx
- BottomNav.tsx
- Reviews page apostrophe escaping
- StoreSettings.tsx `loadData` declaration
- ListingsDashboard.tsx `setLoaded` removal
- SettingsPanel.tsx rewrote with localStorage init
- supabaseCa.ts bundled CA certs
- index.ts CA verification
- next.config.ts CSP hash removal
- package.json postcss bump
- RiderClient `use client"` syntax fix

**Current verification:** `npm run typecheck` is clean and focused ESLint on all marketplace, taxonomy, sitemap, privacy, validation, cookie and header files is clean (the `Header.tsx` route-change `set-state-in-effect` was replaced with a render-time state adjustment). Full `npm run lint` still reports pre-existing `react-hooks` errors in older files, mostly `set-state-in-effect` in `county/[code]/page.tsx`, `CatalogTab.tsx`, `CountiesPage.tsx`, `ZonesPage.tsx` and `StoreSettings.tsx`, plus the conditional hook in `OperatingHours.tsx`. None are in the redesign files or on the launch path.

---

## 🎯 Vercel Deploy Checklist

| Item | Status |
|------|--------|
| `npx tsc --noEmit` | ✅ Clean |
| Focused ESLint on redesign files | ✅ Clean |
| `npm test` | ✅ 145/145 passed |
| `next build` with full pooler `DATABASE_URL` | ✅ Succeeds |
| Vercel deploy from `main` | ✅ Auto-deploy on push (allow a few minutes for propagation) |
| `0025_marketplace_taxonomy.sql` applied | ✅ 48 categories seeded, legacy listings backfilled |
| `0026_mfa_recovery_codes.sql` applied | ✅ Admin MFA recovery codes table live |
| Dynamic category sitemap URLs | ✅ Category pages included in `sitemap.xml` |
| Privacy policy | ✅ `/privacy` linked from footers and sitemap |
| Health-data retention | ✅ 30-day prescription image/symptom clearing; 365-day consultation cleanup |
| Image input validation | ✅ Shared validator on listings, housing, store photos, banners and prescriptions |
| Marketplace photo uploads | ✅ Up to 5 browser-resized seller photos per post; cover in `listings.image`, gallery in `listing_photos` |
| Supabase cookie flags | ✅ Auth cookies forced HttpOnly/Secure/SameSite=Lax |
| Auth-page mobile search | ✅ Hidden on `/login`, `/signup`, `/forgot-password`, `/reset-password` and `/auth/*` |
| Exact-brand Google discovery | ✅ `PataKaribu` and `Pata Karibu` searches return PataKaribu pages |
| CSP hash removed from `next.config.ts` | ✅ Done |
| PostCSS v8.5.33 | ✅ Bumped |
| `SUPABASE_POOLER_CA` added | ✅ Bundled |
| Rider `use client"` fix | ✅ Fixed |
| Counties migration applied | ✅ 47 official counties in DB |
| `0022_store_deal_weight.sql` applied | ✅ admin rotation control live |
| Zone linking in models | ✅ counties → zones → listings, housing, stores, orders, riders |
| `patakaribu.co.ke` Vercel domain | ✅ Production apex + 308 www redirect configured |
| `NEXT_PUBLIC_SITE_URL` | ✅ Set to `https://patakaribu.co.ke` in Vercel Production |

---

## 📈 Merge Status

```
Git Branches:
  main -> synced with dev
  dev  -> synced with main

Current: main and dev point to the same commit (run `git log -1 --oneline` for the current hash).
```

---

## 🚀 Quick Start

```bash
# Install
npm install

# Dev server
npm run dev

# Type check
npx tsc --noEmit --skipLibCheck

# Test suite
npm test  # 145/145 passed

# Database migrations
npx drizzle-kit generate             # Generate new migrations
npx drizzle-kit push                 # Push to Supabase (requires Docker or use supabase CLI)
npm run db:migrate:marketplace        # Apply 0025_marketplace_taxonomy.sql to the configured pooler
npm run db:verify:marketplace         # Check the seeded tree and listing backfill
```

---

## 📚 Related Documentation

- `MAINTAINABILITY_CHECKLIST.md` - Original checklist items
- `package.json` - Scripts and dependencies
- `drizzle.config.ts` - DB migration configuration
- `next.config.ts` - Next.js configuration (CSP, images, etc.)

---

## 🆘 Troubleshooting

| Issue | Resolution |
|-------|------------|
| Blank white screen on Vercel | Check latest build log; ensure all C1-C2.3 items done |
| `npx tsc --noEmit` errors | Typecheck is currently clean; fix any new errors in touched files first |
| DB connection failed | Verify `SUPABASE_POOLER_CA` in `src/db/supabaseCa.ts` |
| Zone/page not found | Ensure `0019_zone_county_link.sql` is applied (CLI history was out of sync; apply directly if needed) |
| RiderClient build error | Check `use client";` → `"use client";` syntax |

---

*Last updated: December 3, 2026*
*Generated by AGENTS.md — keep this file current when adding new modules or refactoring.*

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
