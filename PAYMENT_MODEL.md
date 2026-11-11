# Payment Model — Direct-to-Vendor, Fee Collected Vendor-Side

> **Status:** recommendation for the owner. Nothing here is built yet.
> **Related:** `ADMIN_DASHBOARD_AUDIT.md` §5.2, §6 Phase 2, §9 decision 1.
> **Date:** 12 Nov 2026.

---

## 1. What you asked for

1. Customer's money goes **straight to the vendor** — you never hold it.
2. Your cut is one of: the **difference** on a premium price, a **subscription**, or a **commission** per the store's monetization plan.
3. At checkout the customer sees the **exact paybill/till and amount**, pays, enters their M-Pesa code, and marks it paid.
4. The **vendor verifies receipt before accepting** the order.
5. Vendors sign a **binding online agreement at signup** committing to pay your cut daily.
6. You never want to be the party handling money for vendors.

**My verdict: 1, 2, 3, 4 and 6 are right. Two parts of 2 need inverting, and 5 is enforceable but needs building properly.** Details below.

---

## 2. The one thing that has to change: the fee must be collected **vendor-side**, not hidden in the customer's payment

Today the platform fee is an *invisible markup*: the customer pays `price + fee` into the **vendor's** till, and the vendor is supposed to hand your cut back to you. Under your new model that becomes your single biggest problem:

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

- **Disclose the fee at checkout.** "KSh 500 (includes KSh 50 KijijiMall service fee)". This is worth doing regardless of model: the Consumer Protection Act 2019 is about price transparency, and a disclosed fee is also far easier to enforce against a vendor than a hidden one, because the agreement can point at a number the customer was shown.
- **Freeze the fee onto the order.** The fee is already computed and frozen per order (`orders.platform_fee`) and the plan already lives on the store (`stores.monetization_plan`). The ledger is 80% built — what is missing is the *collection rail* and the *agreement*.

### The fee schedules you already have
`stores.monetization_plan` supports `markup`, `commission`, `subscription`, `lead_fee`, `free`, with per-store percentages, floors and caps. So:

- **Premium / markup** → the vendor's customer price includes your fee; they remit the difference.
- **Commission** → a % of each order's customer price; they remit it.
- **Subscription** → flat monthly, collected by standing order, with plan limits (listing caps, visibility) as the thing they are buying.

All three settle the same way: **accrual in your ledger daily, collection weekly (or monthly for subscriptions)**.

> **On "daily":** make the *obligation* daily in the agreement, but collect **weekly**. A daily STK push to every vendor's phone generates failed prompts (phone off, no funds, airtime), which trains vendors to ignore your messages. Weekly settlement by STK push, with a statement, and a monthly standing order for subscriptions, gets the same money with a fraction of the noise.

---

## 3. The customer→vendor payment: three options, one recommendation

I checked what the M-Pesa rails actually allow. The important finding: **there is no API to read a vendor's M-Pesa statement.** Safaricom's own FAQ states there is no C2C API available, and a C2B callback only reaches the platform if the paybill is *registered to the platform*. So the platform can only verify a payment automatically when it initiated the payment itself.

| Option | How it works | Platform verifies automatically? | Custody risk | Verdict |
|---|---|---|---|---|
| **A. Manual claim + vendor confirms** | Customer pays the vendor's own till, enters the M-Pesa code, marks "I have paid"; vendor checks their statement and confirms | **No** | None | **Start here** |
| **B. Third-party STK aggregator** | A provider (KiPay, Onasis, IntaSend) pushes STK to the vendor's destination till/paybill and webhooks you | Yes | None — they settle straight to the vendor | Good upgrade, but see costs |
| **C. Platform master paybill + vendor sub-tills** | You own the master paybill, each vendor gets a sub-till (this is what `stores.mpesa_till` was designed for) | Yes | **Yes — you hold the float** until you pay vendors out | Contradicts your goal |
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
- **The STK prompt shows the aggregator's name, not "KijijiMall".** Customers will ask why they are paying a company they have never heard of, and vendors will get confused about where the money lands.

### Option C — the master paybill with sub-tills — is the one to avoid

It is technically the cleanest UX and it is what the schema was originally sketched for (`stores.mpesa_till` is documented as "the vendor's M-Pesa sub-till under the master paybill"). But it means **you hold the money** until you pay vendors out, which is exactly the burden you are trying to avoid, and it adds reconciliation plus a regulatory perimeter (a business that holds customers' money and settles to third parties is much closer to a payment service). Keep the field; do not build on it.

---

## 4. The vendor agreement — yes, and it is worth real money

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

## 5. What this means for the build

Phase 2 stops being "Payments & Ledger" and becomes **"Vendor Fees, Agreements & Settlements"**.

### 2a — Agreement + fee ledger + honest checkout (3–4 days, no provider needed)
Works under every variant of the model, so build it first:

- `agreements` + `agreement_versions` tables (version, body, effective date, hash) and a `vendor_agreements` acceptance record (who, when, ip, device, hash, revoked_at).
- `vendor_fee_ledger`: `store_id`, `order_id` (nullable), `kind` (markup_difference | commission | subscription), `amount`, `accrued_on`, `settled_on`, `status` (accrued | settled | waived | disputed), `reference`.
- Checkout shows the **vendor's till/paybill and the exact amount**, plus the disclosed fee line ("includes KSh 50 KijijiMall fee"), and an **M-Pesa code field** + "I have paid" button.
- Vendor dashboard: **"Confirm payment"** action, and the accept/preparing action is blocked until payment is confirmed.
- `order_payments` gains: `pay_to` (till/paybill), `customer_code`, `claimed_at`, `verification` (claimed | vendor_confirmed | disputed), `confirmed_by`, `confirmed_at`.

### 2b — Collecting your cut from vendors (4–6 days, needs Daraja)
- Your own paybill + Daraja app (sandbox first).
- Fee push to the vendor's phone (STK push), **weekly** settlement with a statement; **monthly standing order** for subscriptions.
- Callback closes the ledger row automatically; unmatched or failed pushes go to a collections queue.
- Vendor statement page: what accrued, what was paid, what is outstanding.

### 2c — Automatic customer payment verification (3–5 days + running cost)
Only worth it when volume justifies it. Pick **B** (aggregator) or **D** (vendor's own Daraja) — and check the per-transaction cost against your margin on cheap baskets first.

### 2d — Admin tab "Vendor Fees & Agreements"
Per vendor: plan, agreement status and version, accrued vs settled, disputes, and the ability to waive or adjust a fee (always audited).

---

## 6. What I need from you

1. **Do you accept the inversion?** The fee should be charged to the vendor and collected by you (STK push / standing order), rather than being embedded in the customer's payment and remitted by the vendor. Everything else in this memo follows from that answer. *My recommendation: yes.*
2. **Which fee schedule is the default for a new vendor?** Markup (premium price), commission, or subscription — and can a vendor switch, or is it fixed for a term? *My recommendation: commission by default, subscription as the upgrade, markup only where you negotiate it — and make the fee visible on the checkout either way.*
3. **Is the platform fee disclosed to the customer?** *My recommendation: yes — it is both the safer position under consumer-protection law and the stronger contractual position against a vendor.*
4. **Do you want the customer→vendor payment automatic (aggregator cost per transaction) or manual (free, vendor confirms)?** *My recommendation: manual now, aggregator when volume justifies it.*
5. **Who drafts the agreement?** *My recommendation: a Kenyan advocate, using this memo as the brief, with the terms table and fee definitions I can prepare.*
6. **Do you want daily accrual with weekly collection, or genuinely daily collection?** *My recommendation: daily accrual, weekly collection.*
