# PataKaribu legal readiness audit — privacy policy and terms

> **Status:** internal engineering/compliance review, 6 December 2026.
> **Not legal advice.** The wording and the final documents should be reviewed
> by a Kenyan advocate, especially the consumer, pharmacy, housing and
> liability sections.

This audit looks at what the code actually collects and shares, compares it
with the published `/privacy` page, and sets out what a buyer-facing Terms &
Conditions document still needs.

---

## 1. Executive summary

The privacy policy is a good foundation: it names the controller, explains the
main data uses, lists the main processors, documents cookies and retention, and
points to ODPC. It is **not yet complete enough for launch**.

The bigger gap is that **there is no Terms & Conditions page at all**. The
footer, sitemap and signup flow only link to privacy. Vendors have a separate
agreement, but it is still a draft (`v1-draft`) and it is not the buyer-facing
contract.

Three issues should be fixed before any public launch:

1. **Public review API leaked reviewer phone numbers.** `GET
   /api/store/[slug]/reviews` returned the full `store_reviews` row, including
   `customerPhone`. This has been patched to return only public review fields.
2. **No clickwrap acceptance of Terms/Privacy.** Signup shows a short sentence
   but does not link the documents or record the version accepted.
3. **Health data has no explicit consent step.** The pharmacy form collects
   symptoms and a prescription photo without a health-data consent checkbox.

Other high-priority gaps are set out below.

---

## 2. What the site actually collects

| Category | Examples in the code | Who can see it |
|---|---|---|
| Account identity | name, username, phone, email, sex, date of birth, role, zone, password hash / Supabase Auth identity | account owner, admins |
| Authentication and security | session cookies, MFA factors, hashed recovery codes, failed-login counters, IP address, user agent, auth events | account owner (partly), admins, security tooling |
| Orders | customer name, phone, delivery address, notes, drop-off latitude/longitude, items, totals, payment method, payment confirmation code, delivery OTP, status log, public tracking token | customer, store, assigned rider, admins |
| Payments and vendor ledger | M-Pesa references, payment claims, platform fees, payouts, bank/till details, vendor legal name and registration number | vendor, admin finance |
| Marketplace and services | title, description, price, photos, seller name and phone, category attributes, likes/views | public |
| Housing | address, rent, deposit, photos, landlord name and phone, viewing requests | public (listing), landlord/admin (requests) |
| Pharmacy | name, phone, symptoms, prescription photo, pharmacist notes, linked order | customer, chosen pharmacy, admins |
| Rider | name, phone, zone, current latitude/longitude while sharing is on | customer with the active order, admins |
| Reviews | customer name, phone, rating, comment, verified-purchase flag | name/rating/comment public; phone was leaking until the patch |
| Wishlist and shares | saved items, public share token | owner; anyone with the share link |
| Notifications and addresses | in-app notifications, saved address labels/street/pin | owner, admins |
| Vendor agreement | version, document hash, typed name, accepted IP, user agent, timestamp | vendor, admins |
| Audit | admin actions, actor, target, IP, user agent | admins |

Third parties in the request path: **Supabase** (Postgres, Auth, Storage),
**Vercel** (hosting/functions), **Resend via Supabase Auth** (verification and
password-reset email), **OpenStreetMap** (map tiles), and **WhatsApp** when the
user taps a `wa.me` link. Payments are vendor-direct M-Pesa; the platform does
not process card data.

Cookies/local storage: `km_user`, `sb-*-auth-token`, `km_visitor`,
`km_zone_slug`, `km_view`, plus browser storage for cart, wishlist, theme,
language and zone.

---

## 3. Privacy policy gap analysis

### 3.1 Identity and contact details — **high**

Current text says “operated from Nairobi” and gives `privacy@patakaribu.co.ke`
and a WhatsApp button.

Needed:

- Registered legal entity name (or sole proprietor name), business registration
  number, KRA PIN where appropriate, and physical/postal address.
- A named Data Protection Officer (or privacy lead) with a direct contact.
- ODPC registration number once registered.
- A phone number and complaint channel, not only email/WhatsApp.
- A statement of whether PataKaribu is controller, joint controller or
  processor for each role (marketplace, pharmacy, housing, rider tracking).

### 3.2 Data categories — **high**

The policy omits data the code clearly stores:

- sex and date of birth (collected at signup for the 18+ gate and profile);
- saved addresses and delivery pins;
- reviews (name, phone, comment, verified-purchase link);
- wishlists and public wishlist share links;
- in-app notifications;
- vendor legal name, registration number, till/paybill/bank details, fee ledger
  and payout records;
- MFA recovery codes and authentication events;
- admin audit log IP/user-agent;
- vendor agreement acceptance IP/user-agent;
- delivery OTP, payment claims and payment references;
- public seller/landlord phone numbers and public photos.

### 3.3 Purposes and legal bases — **high**

The policy names contract, legitimate interest and consent, but does not map
them. Add a table with one row per purpose:

| Purpose | Data | Legal basis |
|---|---|---|
| Create and secure an account | identity, auth, security | contract; legitimate interest (security) |
| Fulfil an order | order, address, phone, payment reference | contract |
| Show marketplace/housing posts | listing content, seller/landlord phone | contract; consent for publication |
| Pharmacy consultation | health data, prescription photo | **explicit consent**; vital interests in an emergency |
| Rider live location | precise location | **consent**, withdrawable by the toggle |
| Reviews | name, rating, comment | contract/consent for publication |
| Fraud, spam and abuse prevention | IP, auth events, audit logs | legitimate interest; legal obligation |
| Tax and accounting | order and fee records | legal obligation |
| Legal claims and evidence | agreements, audit records | legitimate interest; legal obligation |

Also explain that refusing consent for health data or location means those
features cannot work, but the rest of the account still can.

### 3.4 Sensitive data and consent — **high**

Health data and precise location need an explicit, recorded consent step, not
just a policy paragraph.

Needed in the product:

- Pharmacy form: a checkbox such as “I consent to PataKaribu and this pharmacy
  processing my symptoms and prescription photo for this consultation”, linked
  to `/privacy#sensitive-data`.
- Rider dashboard: a clear toggle explanation that location is shared with the
  active customer and stored only as the latest position.
- Store the consent text/version and timestamp (or an audit event) so consent
  can be demonstrated.
- A withdrawal route (turn off sharing / delete the consultation) and an
  explanation that withdrawal does not affect prior lawful processing.

### 3.5 Sharing and international transfers — **high**

The policy lists Supabase, Vercel, Resend and OpenStreetMap but does not say
where they process data or what safeguards apply. Kenyan cross-border transfer
rules require appropriate safeguards and transparency.

Needed:

- A sub-processor table: provider, service, data, country/region, safeguard
  (DPA, standard contractual clauses, adequacy decision, etc.).
- Confirmation of the Supabase project region, Vercel function region and
  Resend processing location.
- A statement that store, rider, landlord and pharmacy recipients are separate
  controllers for their own use, not just processors.
- Disclosure of OpenStreetMap tile requests (IP address) and WhatsApp links.
- A “no sale of personal data” statement, already present.

### 3.6 Cookies and local storage — **medium**

The current section is accurate for essential cookies and there is no analytics
or advertising tracker, so a consent banner is not required today. Keep it that
way unless analytics is added.

Needed:

- A proper cookie table with name, purpose, type (essential/functional),
  duration and provider.
- A statement that no non-essential cookies are set, and that adding them will
  trigger a consent banner.
- Explain that clearing browser storage removes cart/wishlist/theme/zone.

### 3.7 Retention — **high**

The current table says “security logs about 7 days”, but auth events are pruned
only on some flows, admin audit logs have no visible retention limit, vendor
agreements are kept indefinitely, and deleted marketplace images can remain in
Supabase Storage. The table must match reality.

Needed:

- Retention for account profile, orders/payment records, listings/housing,
  reviews, wishlists, addresses, notifications, pharmacy data, rider location,
  auth/security logs, admin audit logs, vendor agreements/fee records, and
  backups.
- A deleted-account rule: what is erased, what is anonymised, what is retained
  for tax/legal claims, and for how long.
- A backup-retention statement (deleted data may persist in backups for the
  backup cycle).
- A legal-hold exception.

### 3.8 Data subject rights — **high**

The policy lists access, correction, deletion, stopping a use and portability.
It should also cover:

- restriction of processing;
- objection to legitimate-interest processing;
- withdrawing consent;
- the right not to be subject to solely automated decisions (state that there
  are none today);
- how to make a request, what ID is needed, the response timeline (generally 30
  days under the DPA), and any fee;
- authorised agents;
- how to complain to ODPC, with address/phone/email;
- a manual export process, because there is currently no self-service export.

### 3.9 Security and breach notification — **high**

Current security bullets are good but incomplete. Add:

- access controls and least privilege for staff/pharmacies;
- encryption in transit and at rest (Supabase-managed);
- audit logging for access to health data (currently missing);
- backup and restore arrangements;
- incident response and breach notification to ODPC (within 72 hours where
  required) and to affected users where there is high risk;
- vendor/processor security review;
- no guarantee of absolute security.

### 3.10 Children, marketing and automated decisions — **medium**

- Children: 18+ gate exists, but state the age, the consequence, and the
  deletion route if a child slips through.
- Marketing: there is no marketing email today. If added, use opt-in consent
  and an unsubscribe route, and update the policy.
- Automated decisions: state that there is no profiling or solely automated
  decision-making with legal effect. If fraud scoring is added, disclose it.

### 3.11 Policy governance — **medium**

- Version number as well as “last updated”.
- Change notice and effective date.
- Archive of prior versions.
- English language statement and, ideally, a Kiswahili version.
- Third-party links disclaimer.
- Contact for privacy requests and complaints.

---

## 4. Terms & Conditions — required structure

There is no `/terms` page. Create one and link it from the footer, signup,
checkout and vendor onboarding. The buyer-facing T&Cs should include at least
the following.

### 4.1 Acceptance and eligibility

- Who operates the platform (legal entity, address, contact).
- Acceptance by creating an account, placing an order or posting content.
- 18+ only; accurate information; one account per person/business.
- Electronic acceptance is binding; record version, timestamp and account.

### 4.2 Definitions and platform role

- Define platform, user, buyer, vendor, rider, landlord, pharmacy, listing,
  order, service, content.
- State clearly that PataKaribu is an **intermediary/marketplace**, not the
  seller, landlord, pharmacy, rider or employer.
- State that the contract of sale is between buyer and vendor; the platform
  only provides discovery, ordering and communication tools.
- Explain verification badges: what was checked and what was not guaranteed.

### 4.3 Accounts and security

- Accurate registration data; keep phone/email current.
- Password/OTP/MFA responsibility; notify of unauthorised access.
- No sharing accounts, no bots, no scraping, no circumvention.
- Suspension for fraud, abuse, illegal content, fee default or safety risk.
- Appeal route.

### 4.4 Buyer terms

- Account-only checkout; order confirmation; vendor acceptance.
- Prices in KES; whether delivery and platform fees are included.
- Payment direct to the vendor by till/paybill/bank; the platform does not hold
  funds.
- Payment confirmation code is self-reported and verified by the vendor.
- Delivery OTP handoff; inspect goods on delivery.
- Cancellation, returns and refunds: vendor policy plus statutory consumer
  rights; who to contact; timelines.
- Risk of paying outside the platform / advance payment.
- Marketplace safety: meet in public, inspect before paying, no advance payment.
- Housing: verify the property and landlord independently; never send a deposit
  before viewing; platform is not a letting agent.
- Pharmacy: prescription-only medicines require a valid prescription; the
  pharmacist decides; not for emergencies; call 999/112.
- Services: scope, price and licence are between buyer and provider.

### 4.5 Vendor terms

- Cross-reference the Vendor Participation Agreement and fee schedule.
- Business registration, licences (including PPB for pharmacy), accurate
  listings, lawful goods, tax compliance.
- Store identity and contact details displayed.
- Order acceptance, fulfilment, cancellations and refunds.
- Platform fees, due dates, statements, late payment and suspension.
- No off-platform diversion to avoid fees.
- Data protection obligations for customer data received through the platform.
- Indemnity for unlawful listings and consumer claims.

### 4.6 Rider and delivery terms

- Independent contractor status; no employment/agency.
- Delivery acceptance, safety, location sharing, OTP handoff.
- Failed delivery, cash-on-delivery reconciliation and settlement.
- Prohibited items; right to refuse unsafe deliveries.

### 4.7 Content, reviews and IP

- User content licence to host, display, resize, promote and archive.
- Ownership of photos/text remains with the user.
- Reviews must be honest, based on real experience; no incentives, threats or
  defamation; moderation and removal.
- Prohibited content: illegal goods, stolen property, counterfeits, weapons,
  wildlife, sexual content, personal data, malware, hate speech, harassment.
- Copyright/takedown notice and repeat-infringer policy.
- Platform IP, brand and database rights.

### 4.8 Payments, fees and refunds

- Who charges whom; platform fee disclosure.
- No escrow; no card storage.
- M-Pesa/bank delays and reversals.
- Refund method and timing.
- Chargeback/reversal cooperation.
- Taxes and receipts.

### 4.9 Disclaimers and liability

- Service provided “as available”; no uninterrupted/error-free guarantee.
- No warranty for third-party goods/services/listings.
- Exclusion of indirect/consequential loss, to the extent permitted.
- Cap on liability (for example, fees paid in the prior 12 months).
- **Do not exclude** liability for fraud, death/personal injury caused by
  negligence, or statutory consumer rights.
- Indemnity from vendors/users for their content and breaches.

### 4.10 Suspension, termination and disputes

- Grounds for suspension/termination; notice; content removal.
- Effect on live orders and accrued fees.
- Complaints procedure with contact and response target.
- Negotiation, mediation, then courts of Kenya.
- Governing law: Kenya.
- Survival of payment, liability, IP and dispute clauses.

### 4.11 General

- Changes to terms and notice.
- Severability, waiver, assignment, force majeure.
- Entire agreement.
- Notices and addresses.
- Language.
- Contact details.

---

## 5. Product and code changes needed

| Priority | Change | Why |
|---|---|---|
| P0 | Done: stop returning `customerPhone` from the public store-reviews API | Prevent public phone-number exposure |
| P0 | Add `/terms` page, footer/sitemap links | No buyer contract today |
| P0 | Signup clickwrap + record terms/privacy version | Prove acceptance |
| P0 | Pharmacy health-data consent checkbox + record | Explicit consent for sensitive data |
| P0 | Add legal entity, address, DPO and ODPC details | DPA transparency |
| P1 | Delete Supabase Storage objects when a listing/account is deleted | Erasure must include images |
| P1 | Remove/anonymise reviews on account deletion | Reviews keep name/phone |
| P1 | Make vendor erasure work when orders exist; retain agreement evidence lawfully | `orders.store_id` has no cascade; `vendor_agreements.user_id` cascades |
| P1 | Data export (JSON/CSV) or documented manual process | Portability/access |
| P1 | Expire order tracking and wishlist share tokens | Limit link-based exposure |
| P1 | Real report/takedown flow (current “Report” is a toast only) | Illegal content and consumer safety |
| P1 | Audit-log access to prescriptions/health data | Accountability |
| P1 | Strip EXIF from prescription photos | Location/device metadata |
| P1 | Publish a lawyer-reviewed vendor agreement | It is still `v1-draft` |
| P1 | Vendor identity/licence fields on storefronts | Consumer and pharmacy law |
| P2 | Retention jobs for audit logs/auth events; document backup retention | Retention accuracy |
| P2 | Cookie table and consent banner only if analytics is added | Consent for non-essential tracking |
| P2 | Kiswahili versions of privacy/terms | Accessibility |

---

## 6. Compliance work outside the website

- **ODPC registration** as a data controller/processor, and renewal.
- **Appoint a DPO** (likely advisable given health data and location tracking)
  and publish the contact.
- **Record of Processing Activities (ROPA)** covering every system above.
- **Data Protection Impact Assessment (DPIA)** for pharmacy health data,
  rider location and public marketplace data.
- **Data processing agreements** with Supabase, Vercel, Resend and any other
  processor; confirm sub-processors and transfer safeguards.
- **Breach response runbook** with 72-hour ODPC notification and user
  notification criteria.
- **Data subject request procedure** with identity checks, logs and timelines.
- **Retention schedule** enforced by jobs, not just text.
- **Vendor due diligence**: business registration, PPB licence for pharmacy,
  food handling, landlord verification.
- **Consumer protection review**: price display, refunds, complaints, unfair
  terms, distance selling.
- **Company/tax**: registered entity, KRA PIN, VAT/eTIMS if thresholds apply.
- **Insurance**: cyber liability and professional indemnity.
- **Content moderation policy** and law-enforcement request policy.
- **Security review/pen test** before scale; keep the existing CSP, HSTS,
  HttpOnly cookies and admin MFA.

---

## 7. Information still needed from the owner

1. Registered legal name, registration number, KRA PIN and physical address.
2. ODPC registration status/number and DPO name/contact.
3. Supabase project region, Vercel region and Resend region.
4. Whether the platform ever holds customer money (current model: no).
5. Refund/cancellation policy for vendors and buyers.
6. Delivery liability model and rider engagement status.
7. Pharmacy licensing/PPB arrangements and whether online dispensing is
   permitted for each product.
8. Housing verification standard and deposit handling.
9. Whether marketing emails/SMS are planned.
10. Whether analytics or advertising is planned.

---

## 8. Suggested order of work

**Before launch**

1. Publish a complete privacy policy and buyer T&Cs.
2. Add signup/checkout acceptance and health-data consent.
3. Fix deletion, storage cleanup and review anonymisation.
4. Publish the vendor agreement after legal review.
5. Add legal entity/DPO/ODPC details.
6. Replace the fake report flow or change its copy.

**Within 30 days**

7. ODPC registration, ROPA, DPIA, processor DPAs.
8. Data export and token expiry.
9. Retention jobs and audit logging for health data.
10. Vendor licence/identity display and prohibited-items policy.
11. Breach runbook and complaint procedure.

**Ongoing**

12. Annual policy review, security testing, vendor audits and training.
