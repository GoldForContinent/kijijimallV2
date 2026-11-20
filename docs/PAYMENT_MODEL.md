# Payment Model — Direct-to-Vendor, Fee Collected Vendor-Side

> **Status:** **decided — direct-to-vendor, Phase 2a shipped on `dev`.**
> **Decision (owner):** start with direct-to-vendor. The customer's money goes straight to the vendor's till, the platform's cut is always calculated (and frozen onto each order), and vendors owe it under a signed agreement — with daily tracking of orders and the cut per vendor and an enforcement ladder if they don't pay. Custody/batched payouts remain the recommended upgrade path once regulatory position and provider onboarding are settled (see §4, §7).
> **Related:** `ADMIN_DASHBOARD_AUDIT.md` §5.2, §6 Phase 2, §9 decision 1.
> **Date:** 12 Nov 2026 (decided & 2a built 13 Nov 2026).

---

## 1. What you asked for

**First message:**

1. Customer's money goes **straight to the vendor** — you never hold it.
2. Your cut is one of: the **difference** on a premium price, a **subscription**, or a **commission** per the store's monetization plan.
3. At checkout the customer sees the **exact paybill/till and amount**, pays, enters their M-Pesa code, and marks it paid.
4. The **vendor verifies receipt before accepting** the order.
5. Vendors sign a **binding online agreement at signup** committing to pay your cut daily.
6. You never want to be the party handling money for vendors.

**Then you asked:** *what if the money comes into my own paybill instead — I take my fee off the top and send the vendor their difference, and only then can they accept the order? The problem is transaction costs will be high.*

**My verdict:**

- Your instinct that you should not be handling money **for vendors** is right. But note the distinction: *holding the customer's money and paying the vendor* (custody) is a different job from *collecting a fee from the vendor* — and the second one is the part that actually needs your agreement and your enforcement.
- **The fee must be collected from the vendor, not hidden in the customer's payment** (§2). This is true in *both* models. It is the single change that makes the rest work.
- **Custody (§4) is viable, and once the payouts are batched it is the cheapest route to automatic collection** — ~0.55% inbound, ~KES 0 outbound per order. Your "transaction costs will be high" worry is real, but it comes from paying the vendor *per order*, and you don't need to. On a KSh 1,000 order with a 5% fee, custody-with-batching costs you about **KES 5.50 — 11% of your fee** — against **KES 0** for direct-to-vendor and **KES 1–25** for an aggregator.
- **Custody buys you the thing direct-to-vendor cannot give you:** the fee is deducted at source, so no vendor ever owes you money, the "daily cut" enforcement problem disappears, payment verification is automatic, and your Ledger tab finally tells the truth.
- **Custody also costs you things you must weigh honestly:** a float, reconciliation, refunds that become your problem, B2C reversals that cannot be automated, and a regulatory question (**get a lawyer and Safaricom on this before you build — I am not the right authority, and neither am I able to tell you it is fine**).
- **The agreement (5) is enforceable** (KICA §83J) — but a scanned signature is not, and what actually proves it is the evidence trail (§5).

---

## 2. The one thing that has to change: the fee must be collected **vendor-side**, not hidden in the customer's payment

Today the platform fee is an *invisible markup*: the customer pays `price + fee` into the **vendor's** till, and the vendor is supposed to hand your cut back to you. Under either model that becomes your single biggest problem:

- Your revenue depends entirely on a vendor voluntarily remitting money you never touched.
- You have no receipt, no ledger, no proof — only "you owe us the difference".
- You have no leverage. You cannot deduct, offset or withhold, because the money was never in your account. Your only lever is to delist, which is slow and reputationally expensive.
- A vendor who keeps the fee is not stealing from you — from their side, the customer paid *them* the full amount.

**The fix is small and it is the whole trick: charge the fee to the vendor, not to the customer.**

| | Money the customer pays | Money the platform receives | Proof you hold |
|---|---|---|---|
| **Today (invisible markup)** | `price + fee` → vendor's till | only if the vendor remits | none |
| **Recommended** | `price` → vendor's till | `fee` → **your** paybill, collected from the vendor | Daraja receipt + callback, every time |

Same economics for the vendor (they end up with `price − fee`), completely different risk for you. And the moment the fee is collected *by you, from the vendor*, you have the one thing you were missing: a receipt per payment.

**Keep the markup model if you want it — but charge it to the vendor.** The vendor sets a customer price that includes the platform fee (that is the "premium price" model), and then remits the difference to you under the agreement. Two things make that work:

- **Disclose the fee at checkout.** "KSh 500 (includes KSh 50 PataKaribu service fee)". This is worth doing regardless of model: the Consumer Protection Act 2019 is about price transparency, and a disclosed fee is also far easier to enforce against a vendor than a hidden one, because the agreement can point at a number the customer was shown.
- **Freeze the fee onto the order.** The fee is already computed and frozen per order (`orders.platform_fee`) and the plan already lives on the store (`stores.monetization_plan`). The ledger is 80% built — what is missing is the *collection rail* and the *agreement*.

### The fee schedules you already have
`stores.monetization_plan` supports `markup`, `commission`, `subscription`, `lead_fee`, `free`, with per-store percentages, floors and caps. So:

- **Premium / markup** → the vendor's customer price includes your fee; they remit the difference.
- **Commission** → a % of each order's customer price; they remit it.
- **Subscription** → flat monthly, collected by standing order, with plan limits (listing caps, visibility) as the thing they are buying.

All three settle the same way: **accrual in your ledger daily, collection weekly (or monthly for subscriptions)**.

> **On "daily":** make the *obligation* daily in the agreement, but collect **weekly**. A daily STK push to every vendor's phone generates failed prompts (phone off, no funds, airtime), which trains vendors to ignore your messages. Weekly settlement by STK push, with a statement, and a monthly standing order for subscriptions, gets the same money with a fraction of the noise.

---

## 3. The customer→vendor payment: four options, and the numbers

I checked what the M-Pesa rails actually allow. The important finding: **there is no API to read a vendor's M-Pesa statement.** Safaricom's own FAQ states there is no C2C API available, and a C2B callback only reaches the platform if the paybill is *registered to the platform*. So the platform can only verify a payment automatically when it initiated the payment itself.

| Option | How it works | Platform verifies automatically? | Custody risk | Verdict |
|---|---|---|---|---|
| **A. Manual claim + vendor confirms** | Customer pays the vendor's own till, enters the M-Pesa code, marks "I have paid"; vendor checks their statement and confirms | **No** | None | Free, but no leverage over the vendor's fee — see §2 |
| **B. Third-party STK aggregator** | A provider (KiPay, Onasis, IntaSend) pushes STK to the vendor's destination till/paybill and webhooks you | Yes | None — they settle straight to the vendor | Good upgrade, but KSh 1–25 per order |
| **C. Platform custody** | The customer pays **your** paybill/till; you deduct the fee and pay the vendor (B2C, or Safaricom sub-till settlement) | Yes | **Yes — you hold the float** | **See §4 — with batched payouts this is the cheapest route to automatic collection** |
| **D. Vendor's own Daraja account** | Each vendor onboards with Safaricom Daraja and shares their consumer key/secret/passkey; you push STK and receive callbacks; money lands in the vendor's own account | Yes | None | Works, heavy for SMEs |

### Option A — what you proposed — is sound, with one important condition

Your instinct that the **vendor is the natural verifier** is right: the vendor has the M-Pesa statement, and no one else does. The flow you described is a *co-signed record*: the customer claims a payment, the vendor confirms it from their statement. No fulfilment happens without the vendor's confirmation, so a customer who lies is caught by the vendor, not by you.

Conditions for Option A to hold up:

1. **The vendor's till number and the exact amount must be on screen at checkout** — and repeated in the order tracker. Wrong-number payments are the single biggest source of M-Pesa complaints, and this kills them.
2. **The vendor must confirm *from their statement*, not from the customer's code.** The code is a cross-check, not proof.
3. **The confirmation gates the order.** No confirmation → the order does not move to "preparing". This is the enforcement that makes the whole model safe.
4. **Auto-cancel if nobody confirms.** If the vendor does not confirm within N hours, the order is released and the customer is not charged. Keep this short (24h) so the vendor's stock isn't blocked.
5. **Store the evidence.** On `order_payments`: the till/paybill, the amount, the customer's code, when they claimed, who confirmed, when, and any dispute. That row is what you will look at if a customer complains.

### Option B — the aggregator — is the honest upgrade path

Aggregators push STK to a destination till/paybill and webhook you the result, and explicitly do not hold funds. Two things to price in before you commit:

- **Cost is per transaction and it is not small for small baskets:** roughly KSh 1–25 per successful payment. On a KSh 400 basket that is up to 3% — which can be the entire platform fee. Any per-transaction cost has to sit *below* your margin on small orders, or the model is loss-making for cheap goods (which is most of your catalogue right now).
- **The STK prompt shows the aggregator's name, not "PataKaribu".** Customers will ask why they are paying a company they have never heard of, and vendors will get confused about where the money lands.

### Option C — platform custody — is worth a proper look

It is technically the cleanest UX, and the schema was originally sketched for it (`stores.mpesa_till` is documented as "the vendor's M-Pesa sub-till under the master paybill"). It means **you hold the money** until you pay vendors out, which adds reconciliation and a regulatory perimeter (a business that holds customers' money and settles to third parties is much closer to a payment service).

**But with the 2026 tariff numbers in hand, it is no longer obviously the expensive one — see §4.** Don't dismiss it on cost alone; dismiss it only if the regulatory answer is bad.

---

## 4. Option C in detail — your own paybill, you deduct the fee, you pay the vendor

> **Your proposal:** the customer pays into **your** paybill, you take your fee off the top, you send the vendor their difference with B2C, and only then can the vendor accept the order.

This is the "platform as merchant of record" model, and it is the one most Kenyan marketplaces actually run. It is also the only option where the fee is collected **at source**, so the vendor never owes you anything. That is worth a lot — the entire enforcement ladder in §4 disappears.

**The cost worry is real but it is an artefact of paying per order.** Here are the 2026 published Safaricom tariffs (confirm with your account manager — these are the consumer/business tariff pages, not a quote):

| Rail | Who pays | 2026 cost |
|---|---|---|
| **Customer → platform** via Lipa na M-Pesa **Buy Goods (Till)** | the platform | **KES 0** up to KSh 500, then **0.55%** up to KSh 36,363, capped at KSh 200 |
| **Customer → platform** via **Pochi la Biashara (Paybill)** | depends on the tariff you pick | KSh 0 – 108 per transaction; "customer pays" tariffs push it to the buyer |
| **Platform → vendor** via **Daraja B2C** | the platform | **KES 0 – 13 per payout** (registered users), minimum KSh 10, max KSh 250,000 per transaction |
| **Customer → vendor's own till** (no platform involvement) | the *vendor* | 0 up to KSh 500, then 0.55% — **the platform pays nothing** |

### The cost per order, three ways

For a **KSh 1,000 order** where your fee is 5% (KSh 50):

| Model | Platform's cost | As % of your KSh 50 fee |
|---|---|---|
| **A.** Direct to vendor, vendor confirms | **KES 0** (the vendor absorbs the 0.55%) | 0% |
| **B.** Third-party aggregator | **KES 1 – 25** | **2 – 50% of your fee** |
| **C.** Your paybill + **B2C per order** | KSh 5.50 + ~13 = **~KES 18.50** | **~37% of your fee** |
| **C'.** Your paybill + **batched weekly payouts** | KSh 5.50 + (13 ÷ orders per vendor per week) ≈ **KES 5.50** | **~11% of your fee** |

Read that last row again: **batching is what makes this model cheap.** The B2C fee is a flat KSh 0–13 *per payout*, so if you pay a vendor once a week instead of once per order, the outbound cost per order collapses to almost nothing. Only the 0.55% inbound remains — and on orders under KSh 500, even that is zero, which is most of a Kenyan grocery catalogue.

**So: your instinct to pay the vendor before they accept is what makes it expensive, and you don't need it.**

### Why you don't need it

In this model the platform already knows the money arrived — the Daraja callback tells you. So the gate on the order should be **"the platform confirmed the customer paid"** (instant, automatic, no human), not **"the vendor received their money"** (days later, and not yet true if you batch).

The vendor's flow becomes: *"Paid. KSh 950 is yours. Payout on Friday."* — they accept and prepare immediately, they see a running balance, and their money arrives on a schedule they can plan around. That is how every marketplace works, and vendors understand it immediately.

### The real costs of this model (not the rail fees)

1. **You hold a float.** Between collection and payout you are holding other people's money. Weekly payouts mean you hold about a week of GMV. B2C debits your *utility account*, so it has to be funded.
2. **Refunds become your problem.** "I never got it" → you refund from your float, via a B2C that **cannot be reversed through the API** (Safaricom reversals are a manual job on the org portal). In the direct-to-vendor model that cost and that exposure sit with the vendor.
3. **Reconciliation is now your job.** Every order needs: the customer payment, the fee accrual, the payout allocation and the payout confirmation, tied out. Phase 0 already gave you `order_payments`, `payouts` and `cod_settlements`; Phase 2 needs a daily reconciliation job and a weekly payout run (Supabase `pg_cron` is available).
4. **Payout failures are normal.** Recipient not on M-Pesa, limit breach, insufficient balance in your utility account. You need a retry queue and a "paid manually" fallback — the `payouts` table is already shaped for it.
5. **Regulatory perimeter — check this before you build.** A business that receives customers' money and settles it to third parties is materially closer to a payment intermediary (CBK licensing, trust-account rules) than a business that never touches the money. Many Kenyan marketplaces run this model under a licensed PSP or a bank partner. **Get a lawyer and Safaricom to confirm where you sit** before you go live with a float. I am not qualified to tell you that you are fine.
6. **B2C limits.** KSh 10 minimum, KSh 250,000 maximum per transaction (some sources say new merchants start at KSh 500,000/txn and KSh 2.5M/day). Confirm your ceilings with your account manager before promising vendors same-day payouts.

### What the custody model buys you that the others do not

- **The fee is deducted, never owed.** No vendor can "forget" to pay you, and no agreement has to be enforced for money. The agreement becomes a conduct contract (listing quality, delivery, refunds, disputes) — much easier to write, easier to sign, far less likely to cause friction at signup.
- **Real money in the Ledger & Payouts tab.** True GMV, true vendor balances, true fee revenue. The audit flagged the current finance tab as counting every order status; that gets fixed for free.
- **You control pricing.** You can fund promos, subsidise delivery, run flash sales, and absorb a bad week — all of which are impossible when the vendor holds the money.
- **Disputes are solvable.** You can refund, and you can see the payment.
- **Instant, automatic verification.** No customer code, no vendor statement checking, no "he said / she said".

### The cost of the custody model vs. the direct-to-vendor model, in one line

Direct-to-vendor is **free** and gives you **no leverage** and a collection problem. Custody costs you **~0.55%**, a float, reconciliation and a regulatory conversation — and gives you **automatic collection, real leverage and a solvable dispute process**.

---

## 5. The vendor agreement — yes, and it is worth real money

**It is enforceable.** Kenya's KICA §83J recognises electronic contracts: a contract "shall not be denied validity and enforceability solely on the ground that it was created by use of electronic message(s)", and offer and acceptance by electronic message is valid formation. The Business Laws (Amendment) Act 2020 amended the Law of Contract Act so that contracts can be signed electronically.

Two warnings from the research, both important:

- **Do not rely on a drawn or scanned signature.** A scanned image of a signature is *not* a valid advanced electronic signature and would be unenforceable in litigation (DLA Piper / IKM). A **typed name, a checkbox, or an OTP confirmation** is a valid *simple* electronic signature under KICA — and it is what actually proves acceptance.
- **"Advanced" electronic signatures need a CA-licensed provider in Kenya** (currently only Geda is licensed), so don't design the flow around one.

**What makes the agreement provable is the evidence trail, not the signature.** Capture and store, per acceptance:

| Capture | Why |
|---|---|
| Vendor identity (phone + national ID / business registration number) | Who signed |
| The **exact document version + content hash** | What they agreed to |
| Timestamp, IP, device, user agent | When, from where |
| The action itself (typed name / OTP / checkbox) | Evidence of intent |
| Re-consent when the fee schedule changes | A fee you cannot point to is a fee you cannot enforce |

Store it in an `agreements` table with a version history — this is Phase 2 work below.

**Spend money on a lawyer.** A Kenyan advocate drafting a vendor agreement (fee definition, settlement cycle, suspension, delisting, dispute process, termination) is cheap next to the money at stake, and it is the part that makes the "daily cut" enforceable. The technology makes it *provable*; the drafting makes it *fair and defensible*. Give the lawyer this memo — the structure is the hard part.

**Make the enforcement ladder fair.** Notice → statement → suspend listing → delist, with an appeal window and a settlement route. A vendor who can settle a dispute and keep trading will keep paying; a vendor who cannot will simply stop and take their customers elsewhere.

---

## 6. What this means for the build

Phase 2 stops being "Payments & Ledger" and becomes **"Vendor Fees, Agreements & Settlements"**.

### 2a — Agreement + fee ledger + honest checkout (3–4 days, no provider needed) — **SHIPPED**
Built under the **direct-to-vendor** model (owner's decision):

- `agreement_versions` + `vendor_agreements` (version, body, SHA-256 hash, effective date, draft/published; acceptance records who, when, ip, device/user-agent, typed name, hash, revoked_at). Seeded draft v1 (`0016`) — publish a lawyer-reviewed version before asking vendors to sign in force.
- `vendor_fee_ledger` (renamed from `vendor_settlements`) with `order_id`, `store_id`, `kind` (order_fee | subscription | adjustment | refund), `plan`/`rate` snapshot, `order_total`, `base_amount`, `platform_fee`, `accrued_on`, `status` (accrued | settled | waived | disputed), `due_at`/`paid_at`, `reference`, `note`; plus `vendor_fee_payments`. Accrual is idempotent (one fee line per order).
- Customer sees the **vendor's till and the exact goods amount** on the order tracker, enters their M-Pesa confirmation code and claims "I've paid" (`POST /api/orders/payment-claim`); the vendor confirms from their statement (`markPaid` → `vendor_confirmed`).
- `order_payments` extended: `pay_to`, `claimed_at`, `verification` (unconfirmed | claimed | vendor_confirmed | disputed), `confirmed_by`, `confirmed_at`, `note`. `pay_to` set at order creation.
- Vendor dashboard: "Fees & statement" (balance, overdue, statement, how-to-pay) + till/legal-name settings and agreement banner/page (`/vendor/agreement`).
- Admin "Vendor Fees & Agreements" tab + `GET /api/admin/fees`: daily ledger, per-vendor balances/arrears, agreement status, record payment (oldest-first), waive/dispute/reinstate, `agreementVersion` save/publish.

### 2b — Custody: your paybill + Daraja (4–6 days, needs Safaricom onboarding)
*Only if you pick the custody model.* Prerequisites: your own paybill/till, a Daraja app (sandbox first, 2–5 business days to go live), and a `DATABASE_URL`-style secret for the consumer key/secret/passkey.

- STK push to the platform's till at checkout; the callback closes the payment and unblocks the order (no vendor verification needed).
- Fee accrues to `vendor_settlements` per order (the table already exists from Phase 0).
- **Weekly payout run**: one B2C per vendor per week for the sum of their settled orders' net amounts → `payouts` row → their statement updates. Optional paid "same-day payout" per vendor.
- Callback closes the ledger row automatically; failed payouts go to a retry queue.
- Daily reconciliation job (pg_cron) that ties orders → payments → fees → payouts.

### 2c — Direct-to-vendor instead (2–3 days, no provider)
*If you pick the manual model.* The vendor's till on screen, the customer claims with their code, the vendor confirms from their statement, and the vendor pays **you** the fee (weekly STK push or monthly standing order). The vendor's fee collection rail is Daraja too — you are pushing to *their* phone, not paying *them*.

### 2d — Admin tab "Vendor Fees & Agreements"
Per vendor: plan, agreement status and version, accrued vs settled, disputes, and the ability to waive or adjust a fee (always audited).

---

## 7. What I need from you

1. **Custody or direct-to-vendor?** The cost difference is ~0.55% plus a float and reconciliation (custody) versus zero and a collection problem (direct-to-vendor). Custody also removes the need to enforce the daily cut, and gives you the Ledger tab, pricing control and automatic verification. *My recommendation: **custody with batched weekly payouts** — but confirm the regulatory position with a lawyer and Safaricom first, because that is the one thing I cannot answer for you.*
2. **If custody: is a weekly payout schedule acceptable to your vendors?** (Same-day is possible via a paid instant-payout option, but it costs a B2C per order again.)
3. **Do you accept the inversion?** The fee is charged to the vendor and collected by you (STK push / standing order), rather than being embedded in the customer's payment and remitted by the vendor. *My recommendation: yes.*
4. **Which fee schedule is the default for a new vendor?** Markup (premium price), commission, or subscription — and can a vendor switch, or is it fixed for a term? *My recommendation: commission by default, subscription as the upgrade, markup only where you negotiate it — and make the fee visible on the checkout either way.*
5. **Is the platform fee disclosed to the customer?** *My recommendation: yes — it is both the safer position under consumer-protection law and the stronger contractual position against a vendor.*
6. **Do you want the customer→vendor payment automatic (aggregator cost per transaction) or manual (free, vendor confirms)?** *My recommendation: manual now, aggregator when volume justifies it.*
7. **Who drafts the agreement?** *My recommendation: a Kenyan advocate, using this memo as the brief, with the terms table and fee definitions I can prepare.*
8. **Do you want daily accrual with weekly collection, or genuinely daily collection?** *My recommendation: daily accrual, weekly collection.*
