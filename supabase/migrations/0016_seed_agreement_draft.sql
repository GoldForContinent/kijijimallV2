-- Seed the first version of the vendor agreement as a DRAFT.
--
-- The mechanism (version, hash, acceptance trail) is what makes the
-- agreement enforceable under KICA s.83J. The wording is not: this draft is
-- written from the business model, not by a lawyer. It stays is_draft = true
-- until the owner publishes a reviewed version, and vendors are only ever
-- asked to accept a published one.

begin;

insert into agreement_versions (version, title, body, fee_schedule, is_draft)
values (
  'v1-draft',
  'PataKaribu Vendor Participation Agreement (DRAFT — pending legal review)',
  $body$
# PataKaribu Vendor Participation Agreement

**Status: DRAFT v1.** This wording has not yet been reviewed by a Kenyan
advocate. It is published here so the acceptance trail can be built and
tested. The version that vendors actually sign will replace it.

## 1. Who you are

The vendor ("you") trades on PataKaribu (the "Platform") at the store listed
against your account. Your legal name, registration number and contact
number are recorded against your store.

## 2. How customers pay you

Customers pay you directly, to the M-Pesa till or paybill number shown on
your store. The Platform does not hold customer money and does not settle
your takings to you.

## 3. What the Platform charges

The Platform charges you for each sale on your store, at the rate for your
store's plan:

- **Markup** — the price the customer pays includes the Platform's fee; the
  difference between your price and the Platform's fee is the fee.
- **Commission** — a percentage of the value of each sale.
- **Subscription** — a fixed monthly fee for the plan, regardless of sales.

The rate that applied to a sale is frozen onto that sale when it is placed,
so a change to your plan never alters what you owe for a sale that has
already happened.

## 4. When the fee is earned and when it is due

The fee is earned on a sale when it is both **delivered** and **paid**. Each
fee is listed on your store dashboard, line by line, with the order it came
from, the date it accrued and the date it is due. Fees are due within
**7 days** of accruing.

## 5. How you pay

You pay the Platform by M-Pesa (or another agreed method) to the paybill
number the Platform gives you. Payments are applied to your oldest unpaid
fees first. The Platform will send you a statement showing what accrued,
what has been paid and what remains outstanding.

## 6. If fees go unpaid

If fees are not paid when due, the Platform will:

1. remind you of the outstanding amount and the agreement reference;
2. pause your store listing (existing orders are honoured);
3. close your store listing and end the arrangement, and refer the matter
   for recovery of the amount owed.

Before step 2 you will be notified and given a reasonable opportunity to
settle. Fees may be waived by the Platform, and any waiver is recorded.

## 7. Your obligations

You must: keep your store details, till number and contact number accurate;
deliver what customers order; not misrepresent a product; and pay the fees
in section 3 as they fall due.

## 8. Data

The Platform records your sales, the fees accrued against them, your
payments and your sign-in activity in order to operate the marketplace and
to evidence this agreement. Records are retained for as long as the
arrangement lasts and for the period required by law afterwards.

## 9. Ending the arrangement

Either party may end the arrangement on notice. Fees already earned remain
payable. Ending the arrangement does not remove any obligation already
incurred.

## 10. Acceptance

By accepting, you confirm you have read this agreement, that you are
authorized to bind the business named in section 1, and that you accept the
fee terms in section 3. The Platform records the version you accepted, the
date and time, and the device and network address you accepted it from.
$body$,
  '{"defaultPlan":"markup","dueDays":7,"note":"draft"}'::jsonb,
  true
)
on conflict (version) do nothing;

commit;
