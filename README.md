# KijijiMall — your mtaani, one app

A hyperlocal commerce PWA for Kenyan neighbourhoods (launch zone: **Rafiki**). Verified local stores in one app, with **a different checkout and a different dashboard per business flow**, boda-boda delivery with OTP-secured handoff, a Jiji-style community marketplace, admin-verified housing, and a consult-first pharmacy.

Built with **Next.js 16 (App Router) + SQLite (Drizzle ORM) + Tailwind CSS v4**.

---

## The catalogue is the source of truth

Every trade we support is declared once in [`src/lib/catalogue.ts`](src/lib/catalogue.ts) — **41 business types across 7 groups and 6 flows**. The DB seed, the signup wizard, the homepage row and the `/catalogue` page all read from that file, so they cannot drift apart.

| Group | Types | Flow | What the vendor gets |
|---|---|---|---|
| **Sell products** | 17 (minimart, duka, bakery, butchery, greengrocer, hardware, agrovet, beauty, electronics, furniture, stationery, baby, liquor, gas depot, clothing…) | `shop` | A shelf-and-inventory dashboard: pack queue, stock grid, bulk price edit, sections, deals |
| **Serve food & drinks** | 7 (restaurant, café, fast food, food kiosk, caterer, hotel kitchen, home cook) | `menu` | A kitchen-line dashboard: ticket rail, menu sections, add-ons & options, prep time, busy mode |
| **Repeat delivery** | 4 (water, LPG gas, milk, bread & newspaper) | `reorder` | A refill dashboard: queue, catalogue, delivery windows, settings |
| **List & connect** | 4 (second-hand dealer, farm produce, livestock & poultry, marketplace seller) | `shop` for **second-hand only**, `listing` for the rest | Listings and enquiries — no cart, no delivery |
| **Offer a service** | 7 (fundi, salon, laundry, tutoring, events, transport, other) | `listing` | A service listing with a booking-request inbox, plus its own homepage section |
| **Pharmacy** | 1 | `pharmacy` | A consult inbox, prescription review, a curated OTC shelf and a dispensing queue |
| **Rent out property** | 1 | `housing` | Property listings, viewing requests, admin verification |

Two deliberate rules:

- **Only second-hand is store-capable** from the listing group. Farm produce, livestock and plain marketplace sellers stay listings — you deal directly, no middleman.
- **A pharmacy is never a free-browse cart of medicines.** See below.

Run `npm run db:show` to print the catalogue exactly as the database holds it, or `npm run check:catalogue` to assert its internal consistency.

---

## The pharmacy is consult-first

`src/components/store/PharmacyFlow.tsx` is a different storefront, not a relabelled shop:

1. The first thing on screen is a **pharmacist**, not a shelf.
2. Prescription lines are **never browsable and never even sent to the browser** — the server filters them out and passes only the OTC shelf plus a count of what it held back.
3. A customer either **asks the pharmacist** (symptoms → review → callback) or **uploads a prescription**.
4. Only a narrow **over-the-counter shelf** is openly orderable, and every line says so.

On the vendor side (`PharmacyDashboard.tsx`) the pharmacist reads the queue, picks exactly what to dispense, writes a note, and only then converts the consultation into a delivery order. Nothing leaves the shelf without sign-off.

Verified end to end: create → review → dispense → order → dispensing queue.

---

## Work and rooms come with pictures

Two listing types are judged by their photos before anyone calls, so both carry an ordered photo tour:

- **Service providers** — `/services/[id]` shows a portfolio (`service_photos`) with captions and a keyboard-navigable lightbox. The first photo is also the card cover, and cards say how many photos are inside.
- **Homes** — `/housing/[id]` uses the same gallery (`housing_photos`) with each room captioned, alongside the verified badge and viewing request.

Both render through `src/components/PhotoGallery.tsx`. The landlord form takes up to five photos — tap to add or remove, selection order sets the tour, first is the cover. Every submission returns a private manage link (`/housing/[id]/manage?token=…`) that opens a photo console: add from the bundled library, caption each room, reorder (the first becomes the cover) and delete, up to eight photos. Admins get the same console from **Admin → Houses → Manage photos**.

Seed manage links — change a photo, then reload the public listing:

| Home | Private manage link |
|---|---|
| 2BR flat near Rafiki School | `/housing/1/manage?token=demo-flat-2br` |
| 1BR studio, 5 min from roundabout | `/housing/2/manage?token=demo-studio` |
| 3BR self-contained with plot | `/housing/3/manage?token=demo-family-3br` |
| 2BR self-contained, quiet lane | `/housing/4/manage?token=demo-quiet-lane` |

The token is the credential, so treat the link like a password. `POST /api/housing` stores photos in order and keeps `housing.image` as the cover so cards and search keep working. Seed photos live in `public/img` (Wikimedia Commons, CC-licensed) so the demo runs offline.

---

## Four vendor dashboards, one console

`src/components/vendor/VendorClient.tsx` dispatches on `flowType`:

| Dashboard | File | Mental model |
|---|---|---|
| **Shop** | `ShopDashboard.tsx` | Pack queue → shelf grid → bulk prices → sections → deals |
| **Menu** | `MenuDashboard.tsx` | Three-lane kitchen rail → menu & add-ons → sections → specials → service mode |
| **Reorder** | `ReorderDashboard.tsx` | Queue → catalogue → delivery windows → settings |
| **Pharmacy** | `PharmacyDashboard.tsx` | Consults → shelf → dispensing → settings |

They share a shell (`VendorShell.tsx`) and a data layer (`shared.tsx`) but not a shape — a shop thinks in inventory, a kitchen thinks in tickets, a refill trade thinks in windows, a chemist thinks in reviews.

Delivery windows persist per store in the `settings` table (`deliveryWindows:<storeId>`), so no schema change was needed.

---

## Signup is a three-step wizard

`/signup` → **Account** (customer or business) → **Business** (grouped picker, collapsed by trade) → **Details** (credentials + business name and area).

- Real accounts, **scrypt-hashed passwords** (`src/lib/auth.ts`). Sign in with phone *or* username plus password.
- A business signup creates the account **and** a **pending store** wired to the right flow, seeded with the catalogue's starter categories. An admin verifies it before it reaches customers.
- Demo accounts stay hashless so the one-tap login keeps working.

---

## Run it

```bash
npm install
npm run db:push        # create tables in ./kijiji.db (SQLite file, created automatically)
npm run db:seed        # seed Rafiki demo data
npm run dev            # or: npm run build && npm start
```

The database is a local SQLite file (`./kijiji.db` by default — no server needed). Override the path with `DATABASE_PATH`.

`npm run start:bg` starts the production server **detached**, so it survives a closing terminal.

> **Always build with `--webpack`** (`npm run build` already does). Turbopack is not used.

---

## Demo accounts (`/login`, one tap)

| Persona | Role | Flow | Try |
|---|---|---|---|
| **Achieng Omondi** | Customer | — | Shop, check out (M-Pesa STK simulation), track `/order/2` live, order again |
| **Peter Baraka** | Vendor | shop | `/vendor` — a live order is waiting; accept → ready (pick rider) → pickup → deliver with OTP |
| **Sarah Wanjiru** | Vendor | pharmacy | `/vendor` — two consultations waiting for review, one approved and ready to dispense |
| **James Otieno** | Vendor | menu | `/vendor` — the kitchen rail, add-ons, busy mode |
| **Grace Naliaka** | Vendor | reorder | `/vendor` — delivery windows and the refill queue |
| **Wanjiru K.** | Admin | — | `/admin` — recolour the site, reorder homepage sections, approve stores and houses (with their photo tours), feature deals, add zones |

A fresh order placed as a customer appears instantly in the vendor dashboard (5s poll + sound alert), and its status page updates live via polling.

---

## Checks

```bash
npm run typecheck        # tsc --noEmit
npm run check:catalogue  # every group has types, every type has a flow
npm run check:dashboards # renders all four dashboards with mock data
```

---

## What's configurable without code

Site name/tagline, brand colours (CSS variables injected from DB at runtime), corner radius, WhatsApp number, M-Pesa till, commission, homepage section order + on/off, banners (per zone, scheduled), zones, business types (with flow + starter categories), verification queue (stores + landlords), deal featuring, footer safety note.

---

## Honest scope notes (deliberate demo simplifications)

- Password auth is scrypt-hashed but there is no password reset or SMS verification yet; production would add phone OTP.
- M-Pesa is a simulated STK push; callbacks would be handled idempotently against Daraja in production.
- Prescription photos are stored as data-URLs in SQLite and capped at ~700KB; production would use object storage with virus scanning.
- Live GPS rider tracking (MapLibre + realtime positions) is the next phase — the order state machine and rider assignment are already built for it.
- Demo product and store photos use stock URLs with gradient fallbacks; service portfolios and house tours are bundled CC-licensed files in `public/img` so those pages work offline.
