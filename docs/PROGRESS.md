# PataKaribu — Build Progress

## Phase A — Auth pages (premium)
- [x] Login page: two-column layout, demo users at bottom (customer → /account)
- [x] Signup page: 3-step wizard (Account → Business type → Details), 13 business types
- [x] Wire demo-user quick login to dashboards

## Phase B — Vendor dashboards (split by flow)
- [x] Shop flow (minimarts/bakeries) — ShopDashboard
- [x] Menu flow (restaurants) — MenuDashboard
- [x] Reorder flow (water) — ReorderDashboard
- [x] Pharmacy flow — PharmacyDashboard
- [x] Listings / Services dashboards
- [x] VendorClient dispatches by flowType

## Phase C — Admin dashboard depth
- [x] Operations, Trust & Verification, Audit, Deals, Zones & Types, Brand & Theme, Homepage builder

## Phase D — Community board (normal boxes like housing grid)
- [x] Matched housing grid on homepage

## Phase E — Customer account page
- [x] /account with profile, addresses, orders, favourites, notifications, settings

## Phase F — Colour balance
- [x] Ink is the third pillar; emerald reserved for trust/verification; orange for deals/CTAs
- [x] Admin theme panel controls primary/accent/radius live

## Phase G — Settlement model (Model B: per-product markup)
- [x] Schema: stores.mpesaTill, markupPercent, agreementSignedAt/Version; products.basePrice/platformFee; vendor_settlements table
- [x] Orders API: freezes platformFee at order time (markup% × online_price), COD disabled (M-Pesa only)
- [x] Vendor API: computes basePrice/platformFee on product add/update/bulk-edit; GET returns settlements
- [x] Vendor API: creates vendor_settlements row when order delivered (rider OTP confirmed)
- [x] Vendor dashboard: Settlements tab (pending/paid totals, per-order breakdown)
- [x] Migration applied to patakaribu.db

## Phase H — Production build
- [ ] npm run build && npm run start