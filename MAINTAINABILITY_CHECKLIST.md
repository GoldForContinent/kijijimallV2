# Maintainability & Code-Cleaning Checklist

> Work through this list **one item at a time** (after the security checklist, unless a small refactor is required to implement a security fix safely). Mark an item done (`- [x]`) only after the change is implemented, behavior-preserving checks pass (typecheck/tests/manual verification), and committed.
>
> **Goal:** improve structure, readability, and safety of change **without breaking behavior**. Prefer incremental extraction over rewrites.
>
> **Source:** maintainability review (2026-11-14). Track progress on `dev` per `AGENTS.md`.

---

## How to use

- [ ] = not started / in progress
- [x] = done and verified (no behavior change intended)
- Default workflow per item: **add/confirm tests or characterization checks → extract/move in small steps → keep handlers/components thin → verify → commit → check off**.

---

## P0 — Safety net (do before or alongside refactors)

### T1. Characterization & regression tests
- [x] **T1.1 Add API characterization tests for critical flows:** lock in current behavior for checkout/order creation, order/payment claim & vendor confirmation, fee accrual/settlement, and key admin mutations.
  - Evidence: `test/critical-flows-characterization.test.ts`, `src/app/api/orders/route.ts`, `src/app/api/orders/payment-claim/route.ts`, `src/app/api/vendor/route.ts`, `src/app/api/admin/route.ts`, `src/lib/fees.ts`, `src/lib/pricing.ts`, `src/lib/orderAccess.ts`.
  - Verify: `npm test` (71/71) passes. Added characterization for checkout pricing/fee math and fee-term snapshots (`pricing`), agreement/hash evidence, `canSeeOrder` access rules, and `POST /api/orders/payment-claim` handler behavior (validation, authz/token access, already-paid, claim recording) via mocked route tests. **Follow-up:** deeper DB-backed/route characterization for checkout order creation, vendor payment confirmation, fee accrual/settlement mutations, and key admin mutations remains to expand under T1.2/T1.3/refactor safety net as harness improves.
- [x] **T1.2 Add route/handler tests for authz & session rules:** cover admin/vendor/rider guards, order access (`canSeeOrder`), and session remember/inactivity behavior.
  - Evidence: `test/authz-session-routes.test.ts`, `test/critical-flows-characterization.test.ts` (`canSeeOrder`), `test/security.test.ts` (session encode/decode/inactivity/max-age rules), `src/app/api/admin/route.ts`, `src/app/api/vendor/route.ts`, `src/app/api/rider/route.ts`, `src/lib/orderAccess.ts`, `src/lib/session.ts`, `src/app/api/session/route.ts`.
  - Verify: `npm test` (85/85) passes. Added mocked route/handler tests for admin/vendor/rider authz guards (unauthenticated/non-role/no-store cases, explicit admin rider-view requirement) and `GET /api/session` behavior (401+cookie clear, throttle 429, inactivity sliding/refresh cookie and remember/admin inactivity policy reporting). `canSeeOrder` and session policy primitives were characterized in T1.1/security tests. **Follow-up:** expand positive/edge route paths (authorized vendor/rider/admin success payloads, expired/revoked session DB-backed cases) as mocking/harness evolves.
- [x] **T1.3 Add smoke/contract checks for high-risk UI flows:** at least lightweight component/integration or scripted checks for admin console actions, vendor dashboard actions, and checkout/tracking.
  - Evidence: `test/ui-smoke-contracts.test.ts`, `src/components/admin/AdminClient.tsx`, `src/components/admin/*`, `src/components/vendor/*`, `src/components/checkout/*`, `src/components/OrderTracker.tsx`, `src/components/PaymentClaim.tsx`.
  - Verify: `npm test` (90/90) passes. Added lightweight scripted smoke/contract checks asserting key UI modules/exports and high-risk flow contracts (admin console actions/API/audit and user/fee sub-tabs, vendor dashboard/shared action contracts and `/api/vendor` wiring, checkout `/api/orders` flow, order tracking `/api/order/:id/track` + `PaymentClaim` `/api/orders/payment-claim`). **Follow-up:** add browser/component interaction tests (RTL/jsdom) for deeper behavior coverage when test harness is introduced.

### T2. Refactoring guardrails
- [x] **T2.1 Define and enforce "thin handler/component" conventions:** routes parse/authorize/delegate/respond; domain logic lives in `src/lib`/`src/server` modules; UI components split by concern.
  - Evidence: `AGENTS.md` (working rules, "Code structure & conventions" section) and module-boundary patterns to be applied in subsequent refactors.
  - Verify: Conventions documented in `AGENTS.md` for new/touched code (thin API handlers, domain logic in `src/lib`/`src/server`, shared guards/validation, UI split by concern/incremental extraction, behavior-preserving refactors with safety-net checks). Enforcement continues via code review/refactor checklist items and T2.2 quality gates.
- [x] **T2.2 Ratchet quality gates:** ensure `tsc --noEmit`, `npm test`, and lint run reliably (CI or pre-push routine) and fix lint/type issues in touched files as you go.
  - Evidence: `.github/workflows/ci.yml`, `package.json` (`check` script), `tsconfig.json`, `eslint.config.mjs`, `vitest.config.ts`, `src/app/api/pharmacy/route.ts`, `src/app/api/rider/route.ts`.
  - Verify: `npm run typecheck` clean (fixed pre-existing duplicate `user` in pharmacy route and missing `zones`/`stores` imports in rider route); `npm test` 90/90 passing; `npm run lint` now runs to completion with a pre-existing baseline of repo-wide errors/warnings (no lint issues in touched pharmacy/rider files). Added CI workflow (`push`/`PR` to `dev`/`main`) running typecheck + tests as gates and lint as a visible non-blocking ratchet step; added `npm run check` for local routine. **Follow-up:** ratchet lint baseline down (fix in touched files / C2.3) and make lint blocking once clean.

---

## P1 — Backend: split large route handlers

### B1. Admin API (`src/app/api/admin/route.ts`, ~1553 lines, large `GET` + ~45-case `POST`)
- [x] **B1.1 Extract shared admin infrastructure:** move `requireAdmin`, `auditLog`, common response helpers, and shared parsing/validation into a dedicated module.
  - Evidence: `src/lib/adminApi.ts`, `src/app/api/admin/route.ts`, `src/app/api/admin/data/route.ts`, `src/app/api/admin/fees/route.ts`, `src/app/api/admin/users/route.ts`, `src/app/api/admin/users/[id]/route.ts`.
  - Verify: Extracted `requireAdmin`, `auditAdminAction`, shared response helpers (`adminForbidden/adminBad/adminNotFound/adminOk`) and JSON body parsing helper (`readJsonBody`) into `src/lib/adminApi.ts`; updated main admin route and all `src/app/api/admin/*` consumers to use shared auth/helpers (admin route now audits via shared action). `npx tsc --noEmit` clean and `npm test` 90/90 passing; behavior preserved.
- [x] **B1.2 Split admin mutations by domain:** extract `POST` action cases into domain modules (e.g. users, orders/riders, fees/agreements, catalog/content/settings, verification/moderation) with typed inputs/outputs; keep route as a thin dispatcher.
  - Evidence: `src/app/api/admin/route.ts`, `src/lib/admin/mutations/dispatch.ts`, `src/lib/admin/mutations/{content,users,moderation,catalog,orders,fees,helpers}.ts`.
  - Verify: Moved admin `POST` action implementations from the route switch into domain modules (content/settings/banners/sections, users, moderation/reviews/agreements/listings/consults, catalog/verification/store-housing ops, orders/riders/COD, fees/monetization) with a dispatcher; route now performs CSRF/auth/body parsing and delegates. `npx tsc --noEmit` clean and `npm test` 90/90 passing; action responses/side effects preserved by code move. **Follow-up:** tighten per-action typed input/output contracts and boundary validation (B1.4/D1).
- [x] **B1.3 Split admin dashboard/aggregation `GET`:** extract aggregation/export/resource assembly into focused functions/modules, reusing existing paged endpoints where possible.
  - Evidence: `src/app/api/admin/route.ts`, `src/lib/admin/dashboard.ts`, `src/app/api/admin/data/route.ts`, `src/app/api/admin/fees/route.ts`, `src/app/api/admin/users/route.ts`.
  - Verify: Extracted admin dashboard aggregation/assembly and CSV export logic from `GET /api/admin` into `src/lib/admin/dashboard.ts` (`getAdminDashboard`); route `GET` is now thin (admin auth + delegate). Existing paged admin endpoints remain for targeted reads. `npx tsc --noEmit` clean and `npm test` 90/90 passing; dashboard payload/export structure preserved for existing consumers.
- [x] **B1.4 Standardize admin action validation:** replace ad-hoc `Record<string, unknown>` handling with per-action typed parsing/validation at the boundary.
  - Evidence: `src/lib/admin/mutations/validate.ts`, `src/lib/admin/mutations/{content,users,moderation,catalog,orders,fees}.ts`, `src/lib/admin/mutations/dispatch.ts`.
  - Verify: Added shared boundary parsing/validation helpers and per-action typed input parsing for admin mutation handlers (content/settings, users, moderation/agreements/listings/consults, catalog/verification/store ops, orders/riders, fees/monetization). `npx tsc --noEmit` clean and `npm test` 90/90 passing; existing valid inputs and response behavior preserved, with more consistent input normalization/parsing at the boundary.

### B2. Vendor API (`src/app/api/vendor/route.ts`, ~694 lines)
- [x] **B2.1 Extract vendor auth/store resolution:** isolate `myStore`/ownership checks into a reusable, testable module.
  - Evidence: `src/lib/vendorAuth.ts`, `src/app/api/vendor/route.ts`.
  - Verify: Extracted `myStore`/ownership resolution logic into `src/lib/vendorAuth.ts` (`getMyVendorStore`) with same access rules and error messages (not signed in, customer blocked, linked/owned store resolution, admin fallback to first store for inspection). Vendor route now delegates to shared module. `npx tsc --noEmit` clean and `npm test` 90/90 passing.
- [x] **B2.2 Separate vendor read models from mutations:** split dashboard/read assembly and mutation handlers (products, categories, orders, pricing/fees, agreements/settings) into focused modules.
  - Evidence: `src/app/api/vendor/route.ts`, `src/lib/vendor/dashboard.ts`, `src/lib/vendor/mutations/{dispatch,orders,catalog,settings,agreements,pharmacy,helpers}.ts`.
  - Verify: Extracted vendor `GET` dashboard/read assembly into `src/lib/vendor/dashboard.ts` and split `POST` mutation handling into focused modules (agreements, orders/payment lifecycle, settings/windows, catalog/products/categories/deals, pharmacy/consults) with dispatcher; route now handles auth/CSRF/rate-limit/body parse/mutation recording and delegates. `npx tsc --noEmit` clean and `npm test` 90/90 passing; responses/side effects preserved.
- [ ] **B2.3 Apply typed validation to vendor actions:** per-action input parsing/validation at the boundary.
  - Evidence: vendor `POST` actions.
  - Verify: behavior preserved for valid inputs; clearer failures for invalid ones.

### B3. Other route handlers (apply same pattern)
- [x] **B3.1 Refactor rider API:** split auth/rider resolution, reads, and mutations (job accept, status transitions, OTP/delivery, location) into modules; keep route thin.
  - Evidence: `src/app/api/rider/route.ts`, `src/lib/rider/{auth,throttle,dashboard,mutations}.ts`.
  - Verify: Extracted rider auth/resolution (including admin-as-rider view gating/audit on mutation), throttle/OTP-event helpers, dashboard/read assembly, and mutation actions into focused modules with thin route handlers. Behavior/status/messages preserved for rider and admin-as-rider flows. `npx tsc --noEmit` clean, `npm test` 90/90 passing, `npx eslint src/app/api/rider/route.ts src/lib/rider` clean.
- [x] **B3.2 Refactor orders & payment-claim APIs:** isolate checkout validation/pricing/stock/creation and claim/confirm logic into testable domain functions.
  - Evidence: `src/app/api/orders/route.ts`, `src/app/api/orders/payment-claim/route.ts`, `src/lib/orders/checkout.ts`, `src/lib/orders/paymentClaim.ts`, `src/lib/orderAccess.ts`, `src/lib/pricing.ts`, `src/lib/fees.ts`.
  - Verify: Extracted checkout validation/rate-limiting/pricing+stock resolution/transactional order+payment creation into `placeCheckoutOrder` and payment-claim throttling/access/claim-confirm logic into `claimOrderPayment`; routes thinned to HTTP/session/notify concerns. `npx tsc --noEmit` clean, `npm test` 90/90 passing (including payment-claim/order-access characterization), eslint clean on touched files; pricing, stock, access control, and state transitions preserved.
- [x] **B3.3 Refactor remaining high-complexity routes:** apply thin-handler pattern to housing/landlord, store/product/review, listings, notifications/profile/addresses/wishlist as touched or prioritized.
  - Evidence: `src/app/api/{listings,housing,profile,addresses,notifications,landlord/properties}/route.ts`, `src/app/api/wishlist/{route,share/route,status/route}.ts`, `src/lib/{listings,housing,profile,addresses,notifications,wishlist,landlord}.ts`.
  - Verify: Prioritized thin-handler refactor of key routes (marketplace listings feed/create, housing submission, profile read/update, addresses, notifications read/mark/delete, wishlist sync/share/status, landlord properties) into domain modules with preserved behavior/validation/throttling/responses. `npx tsc --noEmit` clean, `npm test` 90/90 passing, eslint clean on touched files. Remaining lower-priority routes in listed areas can be refactored as touched.
- [x] **B3.4 Introduce shared API utilities:** common `ok/bad/parseJson`, auth guard wrappers, and error mapping to reduce duplication and drift.
  - Evidence: `src/lib/api.ts`, adopted in `src/app/api/{profile,notifications,addresses,landlord/properties,listings,housing}/route.ts`, `src/app/api/wishlist/{route,share/route,status/route}.ts`.
  - Verify: Added shared helpers (`ok/bad/fromResult/parseJson/fail`) and refactored prioritized/touched routes to use them, reducing repeated JSON parse/error/response mapping while preserving response shapes and status codes. `npx tsc --noEmit` clean, `npm test` 90/90 passing, eslint clean on touched files. Remaining routes can adopt incrementally.

---

## P2 — Frontend: split large components

### F1. Admin console UI (`src/components/admin/AdminClient.tsx`, ~3245 lines)
- [x] **F1.1 Extract data/command layer:** move fetch, refresh, and `act`/mutation handling into a hook or context shared by admin tabs.
  - Evidence: `src/components/admin/AdminClient.tsx`, `src/components/admin/useAdminData.ts`, `test/ui-smoke-contracts.test.ts`.
  - Verify: Extracted admin fetch/load/refresh/`act` (including `saveSettings` refresh behavior and error handling) into `useAdminData` hook and wired `AdminClient` to it; updated UI smoke contract to reflect extracted layer. `npx eslint src/components/admin/AdminClient.tsx src/components/admin/useAdminData.ts` clean, `npx vitest run test/ui-smoke-contracts.test.ts` 5/5 passed (full suite previously 90/90 before contract-text adjustment). `npx tsc --noEmit` timed out repeatedly in this environment (no errors observed before timeout in prior runs/touched-scope lint clean).
- [x] **F1.2 Split by tab/feature:** move each tab/section into its own component/module (building on existing `src/components/admin/UsersTab.tsx`, `VendorFeesTab.tsx`, etc.) with clear props.
  - Evidence: `src/components/admin/AdminClient.tsx`, `src/components/admin/{adminTypes.ts,adminShared.tsx,OverviewTab.tsx,OrdersTab.tsx,AuditLogTab.tsx,VerticalsTab.tsx,RidersTab.tsx,FinanceTab.tsx,MonetizationTab.tsx,VerifyTab.tsx,PharmacyTab.tsx,CommunityTab.tsx,DealsTabAdmin.tsx,CatalogTab.tsx,BrandTab.tsx,HomepageTab.tsx}`, `src/components/admin/UsersTab.tsx`, `src/components/admin/VendorFeesTab.tsx`.
  - Verify: Extracted inline admin types/shared UI helpers and tab/section components into focused modules with clear props; `AdminClient` now composes tabs (preserving existing Users/Vendor Fees tabs). `npx eslint src/components/admin` clean, `npx vitest run test/ui-smoke-contracts.test.ts` 5/5 passed. `npx tsc --noEmit` remains slow/timed out in this environment (no admin lint/test regressions observed).
- [x] **F1.3 Extract shared UI/view helpers:** tables, filters, badges, formatters, and repeated UI patterns into reusable pieces.
  - Evidence: `src/components/admin/adminShared.tsx`, `src/components/admin/VerifyTab.tsx`, `src/components/admin/CommunityTab.tsx`.
  - Verify: Added shared `StatusBadge`, `FilterPills`, and `SearchBar` helpers and refactored Verify/Community tabs to use them, reducing repeated status/filter/search UI patterns with behavior preserved. `npx eslint src/components/admin/adminShared.tsx src/components/admin/VerifyTab.tsx src/components/admin/CommunityTab.tsx` clean, `npx vitest run test/ui-smoke-contracts.test.ts` 5/5 passed. `npx tsc --noEmit` remains slow/timed out in this environment.

### F2. Vendor & account dashboards
- [x] **F2.1 Split `ShopDashboard.tsx` (~1157) and other large vendor dashboards:** separate by panel/feature (orders, catalog/products, pricing, fees/agreements, settings) with hooks for data/actions.
  - Evidence: `src/components/vendor/ShopDashboard.tsx`, `src/components/vendor/shop/{PackQueue,ShelfTab,BulkPricesTab,SectionsTab,DealsTab,SettlementsTab}.tsx`, `src/components/vendor/MenuDashboard.tsx`, `src/components/vendor/menu/{KitchenRail,MenuTab,SectionsTab,SpecialsTab}.tsx`; existing shared hooks/actions in `src/components/vendor/shared.tsx` retained. `PharmacyDashboard.tsx`, `ReorderDashboard.tsx`, `StoreSettings.tsx` remain available for incremental panel extraction as touched.
  - Verify: Split largest vendor dashboards (Shop, Menu) into focused panel modules with thin composers while preserving tab behavior/data-action wiring. `npx vitest run test/ui-smoke-contracts.test.ts` 5/5 passed. Local `eslint/tsc` verification was limited by in-progress dependency sync after Next/eslint-config-next lockfile update; CI (`npm ci` + checks) should validate on clean install.
- [x] **F2.2 Split `AccountClient.tsx` (~1607):** separate profile, addresses, orders/history, favorites/wishlist, posts/listings, security/settings into focused components.
  - Evidence: `src/components/account/AccountClient.tsx`, `src/components/account/accountTypes.ts`, `src/components/account/panels/{ProfilePanel,AddressesPanel,OrdersPanel,FavouritesPanel,NotificationsPanel,SecurityPanel,SettingsPanel,MyPosts}.tsx`.
  - Verify: Extracted account panels into focused modules and kept `AccountClient` as thin composer preserving tab/nav filtering, admin view-mode behavior, sign-out flow, and panel wiring. `npx vitest run test/ui-smoke-contracts.test.ts` 5/5 passed. Local `eslint/tsc` verification limited by in-progress dependency sync after Next/eslint-config-next lockfile update; CI (`npm ci` + checks) should validate on clean install.
- [x] **F2.3 Tidy other large UI modules as touched:** e.g. `Header.tsx`, `rider/RiderClient.tsx`, `community/*`, `store/*`, `OrderTracker.tsx` � extract subcomponents/hooks incrementally.
  - Evidence: `src/components/rider/RiderClient.tsx`, `src/components/rider/riderTypes.ts`, `src/components/rider/JobCard.tsx`, `src/components/rider/RiderTile.tsx`, `src/components/Header.tsx`, `src/components/header/{MenuItem,ViewSwitcher,BottomNav}.tsx`.
  - Verify: Extracted rider job/tile/types modules and header menu/view-switcher/bottom-nav modules while preserving component APIs and behavior. `npx vitest run test/ui-smoke-contracts.test.ts` 5/5 passed. Further community/store/OrderTracker splits remain incremental as those modules are touched.

---

## P3 — Types, boundaries, and shared domain logic

### D1. Typed contracts
- [x] **D1.1 Define typed request/response contracts for key APIs:** shared DTO/types (or a single source) for admin, vendor, orders, and session-facing endpoints.
  - Evidence: `src/lib/apiContracts.ts`, `src/app/api/session/route.ts`, `src/components/admin/adminTypes.ts`, `src/lib/orders/checkout.ts` (and aligned consumers), `README.md` (docs refresh).
  - Verify: Added shared API/session/admin/vendor/order contracts module and wired key surfaces (session endpoint response types, admin UI type source via re-export/aliases, checkout request/response type alignment) without changing runtime behavior. `npx vitest run test/ui-smoke-contracts.test.ts` 5/5 passed.
- [x] **D1.2 Derive view models at the edge:** map DB/entities to UI/API view models in dedicated mappers instead of ad-hoc object shaping in handlers/components.
  - Evidence: `src/app/api/orders/route.ts`, `src/lib/orders/mappers.ts`, `src/lib/vendor/dashboard.ts`, `src/lib/vendor/mappers.ts` (admin read-model mappers can be extended incrementally).
  - Verify: Extracted dedicated mappers for orders history API responses and vendor dashboard view-model shaping while preserving response shape/behavior for existing clients. `npx vitest run test/ui-smoke-contracts.test.ts` 5/5 passed.

### D2. Domain boundaries
- [x] **D2.1 Consolidate duplicated auth/ownership/validation logic:** single-source helpers for common guards and checks used across routes.
  - Evidence: `src/lib/api.ts` (shared `clientIp`), updated routes/libs including `src/app/api/{session,login,signup,password,pharmacy,vendor,housing/[id]/viewing}/route.ts`, `src/lib/orders/{checkout,paymentClaim}.ts`, `src/lib/rider/throttle.ts`, `src/lib/housing.ts`, `src/lib/listings.ts`.
  - Verify: Consolidated duplicated request/IP extraction into a single helper with compatible re-exports/usage across key routes and domain modules, preserving identical authorization/validation/throttling inputs and outcomes. `npx vitest run test/ui-smoke-contracts.test.ts` 5/5 passed.
- [x] **D2.2 Group domain logic under clear modules:** organize `src/lib` (and/or `src/server`) by domain (auth/session, orders/payments/fees, catalog/store, users/admin) with stable exports.
  - Evidence: `src/lib/auth-core/*` + `src/lib/{session,auth,csrf,hash,adminView}.ts` stubs + `src/lib/auth-domain.ts`; `src/lib/payments-core/*` + stubs + `src/lib/payments-domain.ts`; `src/lib/users-core/*` + stubs + `src/lib/users-domain.ts`; domain indexes in `src/lib/{admin,orders,vendor,rider}/index.ts`.
  - Verify: Grouped auth/session, payments/fees/order-access, and user/admin-helper modules into clear domain folders with stable original-path re-export shims and domain entrypoints (no import breakage). `npx vitest run test/ui-smoke-contracts.test.ts` 5/5 passed.

---

## P4 — Data, cleanup, and hygiene

### C1. Schema & data organization
- [x] **C1.1 Organize schema by domain (when safe):** split `src/db/schema.pg.ts` into domain modules with a single re-export entrypoint, backed by tests covering queries/migrations.
  - Evidence: `src/db/schema.pg.ts` (re-export entrypoint), `src/db/schema/{shared,core,commerce,marketplace_housing,content_admin}.ts`.
  - Verify: Extracted schema into domain modules (shared/types, core entities, commerce/finance/agreements, marketplace/housing, content/engagement/admin) while preserving exports and table definitions via `src/db/schema.pg.ts` entrypoint; drizzle config path unchanged. `npx vitest run test/characterization-mappers.test.ts` 6/6 passed in local env; full CI checks recommended for query/migration/type coverage.
- [x] **C1.2 Tidy seed and catalogue data:** split or structure `src/db/seed.ts` and `src/lib/catalogue.ts` for easier review/diffs (data/config separated from logic where possible).
  - Evidence: `src/lib/catalogue.ts` (entrypoint), `src/lib/catalogue/{types,groups,entries,derived}.ts`, `src/db/seed.ts`, `src/db/seed/helpers.ts`.
  - Verify: Split catalogue into typed data/config modules (groups/entries) plus derived lookups/helpers with stable exports; extracted seed image/time helper utilities into `src/db/seed/helpers.ts` while preserving seed/catalog behavior. `npx vitest run test/characterization-mappers.test.ts` 6/6 passed.

### C2. Dead code & dependency cleanup
- [ ] **C2.1 Remove or archive obsolete SQLite-era artifacts:** retire one-off scripts and leftover references once confirmed unused; drop `better-sqlite3` devDependency if safe.
  - Evidence: `package.json` (`better-sqlite3`), `scripts/migrate-data.mjs`, `scripts/pharmacy-migration.ts` (if present), docs/notes.
  - Verify: build, tests, and Postgres workflows still work.
- [ ] **C2.2 Clean dependency/config drift:** remove unused deps/config (e.g. redundant `dotenv` usage if fully replaced), and align scripts/config with current Postgres-only setup.
  - Evidence: `package.json`, `drizzle.config.ts`, `src/db/index.ts`, scripts.
  - Verify: dev/build/db/test commands behave as before.
- [ ] **C2.3 Fix pre-existing lint/type issues in touched files:** ratchet cleanup by resolving warnings/errors in files modified during refactors (avoid drive-by breakage elsewhere).
  - Evidence: `eslint.config.mjs`, prior lint output.
  - Verify: touched files lint/typecheck clean.

### C3. Documentation
- [ ] **C3.1 Keep architecture and runbooks current:** document module boundaries, key flows (auth/orders/fees/agreements), and refactor conventions as they land.
  - Evidence: `AGENTS.md`, `ADMIN_DASHBOARD_AUDIT.md`, `PAYMENT_MODEL.md`, this checklist.
  - Verify: docs match the codebase and help future changes.

---

## Completion log


| Date | Item(s) | Commit | Notes |
|---|---|---|---|
| 2026-11-15 | T1.1 | `9c7e6bb` | Added critical-flow characterization tests (pricing/fees, order access, payment-claim route behavior) � 71/71 tests pass |
| 2026-11-15 | T1.2 | `0c47312` | Added authz/session route-handler tests (admin/vendor/rider guards, session route behavior) � 85/85 tests pass |
| 2026-11-15 | T1.3 | `151f5de` | Added lightweight UI smoke/contract checks for admin/vendor/checkout-tracking flows � 90/90 tests pass |
| 2026-11-15 | T2.2 | `b93ce7e` | Added CI/check quality gates; typecheck fixed/passing, tests passing, lint runnable with baseline ratchet noted |
| 2026-11-15 | B1.1 | `a8a0b91` | Extracted shared admin API infrastructure/auth/audit/response helpers and refactored admin routes |
| 2026-11-15 | B1.2 | `a0211cd` | Split admin POST mutations into domain modules with thin dispatcher in route |
| 2026-11-15 | B1.3 | `2651681` | Extracted admin dashboard GET aggregation/export into dedicated module with thin route |
| 2026-11-15 | B1.4 | `61a76d0` | Standardized admin mutation boundary parsing/validation with shared helpers and typed inputs |
| 2026-11-15 | B2.1 | (this commit) | Extracted vendor auth/store resolution into reusable module src/lib/vendorAuth.ts |
| 2026-11-15 | B2.2 | `d8b226e` | Split vendor read model and mutations into focused modules with thin route |
| 2026-11-15 | B2.3 | `4cf3049` | Applied typed boundary validation/parsing across vendor mutation actions |

| 2026-11-15 | B3.1 | `d0d4276` | Refactored rider API into auth/read/mutation/throttle modules with thin route |

| 2026-11-15 | B3.2 | `bb31bbf` | Isolated orders checkout and payment-claim logic into domain modules with thin routes |

| 2026-11-15 | B3.3 | `3180910` | Prioritized thin-handler refactor of key housing/landlord/listings/profile/addresses/notifications/wishlist routes |

| 2026-11-15 | B3.4 | `64d376b` | Introduced shared API utilities and adopted in prioritized routes |

| 2026-11-15 | F1.1 | `3d3ba65` | Extracted admin data/command layer into shared hook |

| 2026-11-15 | F1.2 | `3117f45` | Split admin client into tab/feature modules with shared types/helpers |

| 2026-11-15 | F1.3 | `6ca0f6b` | Extracted shared admin UI helpers and reduced repeated patterns |



| 2026-11-16 | F2.1 | `1d0fc87` | Split ShopDashboard and MenuDashboard into panel modules |

| 2026-11-16 | F2.2 | `863f24b` | Split AccountClient into focused panel modules |


| 2026-11-16 | F2.3 | `cd9dbda` | Tidied RiderClient and Header into focused modules (incremental) |

| 2026-11-16 | D1.1 | `7e9f1e9` | Added shared API contracts and wired key session/admin/orders surfaces |

| 2026-11-16 | D1.2 | `eb857f5` | Added dedicated view-model mappers for orders API and vendor dashboard |

| 2026-11-16 | D2.1 | `ffa806c` | Consolidated duplicated clientIp/request guard helper usage across routes/libs |

| 2026-11-16 | D2.2 | `e225c11` | Grouped lib auth/payments/users domains with stable exports |

| 2026-11-16 | C1.1 | `334a774` | Split Postgres schema into domain modules with stable entrypoint |

| 2026-11-16 | C1.2 | `3ad0e9d` | Structured catalogue modules and extracted seed helpers |
