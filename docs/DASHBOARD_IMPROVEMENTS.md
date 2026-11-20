# PataKaribu — Dashboard Improvements Plan

## Background

The project has two staff dashboards:

| Dashboard | Route | Main component | API route |
|---|---|---|---|
| Rider (boda) | `/rider` | `src/components/rider/RiderClient.tsx` | `src/app/api/rider/route.ts` |
| Admin | `/admin` | `src/components/admin/AdminClient.tsx` (2,782 lines) | `src/app/api/admin/route.ts` |

Pre-existing typecheck bugs in `src/components/Header.tsx` (unclosed JSX paren + duplicate variable declarations) were already fixed; `tsc --noEmit` now passes cleanly.

Remaining **lint errors** (11 errors, 1 warning) must be fixed first.

---

## Phase 0 — Lint fixes (do first)

### `react-hooks/set-state-in-effect` (most files)
Calling `setState` synchronously inside `useEffect` body causes cascading renders.

| File | Line | Issue |
|---|---|---|
| `Confetti.tsx` | 22 | `setBits(...)` inside effect |
| `Header.tsx` | 54 | `setZone(z)` inside effect |
| `StoreGrid.tsx` | 37 | `setZoneSlug(z.slug)` inside effect |
| `ThemeToggle.tsx` | 19 | `setMode(...)` inside effect |
| `AdminClient.tsx` | 430 | `load()` (which calls `setData`) inside effect |
| `CartContext.tsx` | 72 | `setLines(...)` inside effect |
| `RiderClient.tsx` | 118 | `load()` (which calls `setData`) inside effect |
| `vendor/shared.tsx` | 144 | `load()` (which calls `setData`) inside effect |
| `WishlistContext.tsx` | 87 | `setItems(parsed)` inside effect |

### `react-hooks/purity`
| File | Line | Issue |
|---|---|---|
| `vendor/MenuDashboard.tsx` | 212 | `Date.now()` called during render |

### `react-hooks/refs`
| File | Line | Issue |
|---|---|---|
| `vendor/shared.tsx` | 126 | `soundRef.current = sound;` during render |

### `react-hooks/exhaustive-deps` (warning)
| File | Line | Issue |
|---|---|---|
| `vendor/shared.tsx` | 198 | Missing dependency `placed` |

---

## Phase 1 — Rider dashboard improvements

### UX / real-time
1. **Auto-polling with sound alerts** — poll `/api/rider` every 5s (like vendor dashboards) and play a sound on new available jobs / status changes.
2. **Live GPS map view** — MapLibre integration placeholder (README flags this as next phase); show rider's current zone and order pickup/drop-off pins.
3. **Connectivity indicator** — show online/offline sync status and last-synced timestamp.

### Earnings & history
4. **Completed job history tab** — separate from active "mine" tab; show past deliveries with dates and totals.
5. **Earnings breakdown** — delivery fees earned, tips, COD remitted vs outstanding, daily/weekly totals.
6. **Performance metrics** — on-time delivery rate, completion rate, customer rating, active jobs count.

### Job handling
7. **Issue / report flag** — rider can flag problems (customer not home, wrong address, safety issue) with a note; notifies admin.
8. **OTP input consistency** — `maxLength={6}` vs helper text says "4-digit delivery code"; unify to 4 digits.
9. **Job detail expansion** — tap an active job to see full item breakdown, store contact, and navigation shortcuts.

---

## Phase 2 — Admin dashboard improvements

### Order desk
10. **Pagination** — API caps at 150 orders; add paginated fetching and UI pagination controls.
11. **Date-range filters** — filter orders and finance by day/week/month/custom range.
12. **Export** — CSV export for order book, merchant payout ledger, rider COD report.

### Bulk & workflow
13. **Bulk actions** — select multiple orders/riders/listings for batch status change, assign, delete, or hide.
14. **Admin audit log** — immutable log of admin actions (who changed what status, when, with reason); visible in a new "Audit Log" tab.
15. **Structured status-change reasons** — dropdown/category + free text for order status transitions instead of free-form note.

### Finance & fleet
16. **Finance computed in SQL** — move commission/payout aggregation out of the in-memory API route into database queries for scale.
17. **Rider performance metrics** — ratings, on-time %, cancellations, completion rate beyond raw job counts.
18. **Store performance metrics** — sales volume, rating trend, order count trends.

### Notifications & contact
19. **Admin notification center** — in-app feed for low-stock alerts, pending verifications, failed COD remittances, delayed kitchen tickets.
20. **Quick contact shortcuts** — WhatsApp click-to-chat and `tel:` call buttons on order inspection, rider rows, and store rows.

### Overview customization
21. **Customizable KPI strip** — admin can reorder/toggle which KPI tiles appear on the overview tab.

---

## Phase 3 — Shared polish

22. **Responsive tables** — ensure admin order and rider tables scroll well on mobile/tablet.
23. **Loading skeletons** — replace bare "Loading…" text with skeleton screens across both dashboards.
24. **Error boundaries** — wrap dashboard tabs so one failing tab doesn't blank the whole console.
25. **Keyboard shortcuts** — `?` to show help, quick-jump keys to tabs, `R` to refresh.

---

## Implementation order

1. Phase 0: Fix all lint errors (this turn).
2. Phase 1: Rider improvements (auto-poll + sound, history tab, earnings, OTP fix, issue flag).
3. Phase 2: Admin improvements (pagination, date filters, export, bulk actions, audit log, finance SQL).
4. Phase 3: Shared polish (skeletons, error boundaries, shortcuts).

After each change, run `npm run typecheck` and `npm run lint` to keep the build green.
