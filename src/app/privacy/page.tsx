import Link from "next/link";
import type { ReactNode } from "react";
import { LockKeyhole, Mail, ShieldCheck } from "lucide-react";
import { PageHead } from "@/components/ui";
import { pageMetadata } from "@/lib/seo";
import {
  CONSULTATION_RETENTION_DAYS,
  PRESCRIPTION_IMAGE_RETENTION_DAYS,
} from "@/lib/consultations/policy";

export const metadata = pageMetadata({
  title: "Privacy policy",
  description:
    "How PataKaribu collects, uses, stores and deletes personal data, including order details, prescription photos and rider location.",
  path: "/privacy",
});

const LAST_UPDATED = "3 December 2026";

function Section({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="border-t border-edge pt-7">
      <h2 id={id} className="font-display text-lg font-extrabold tracking-tight md:text-xl">
        {title}
      </h2>
      <div className="mt-3 space-y-3 text-sm leading-relaxed text-quiet">{children}</div>
    </section>
  );
}

function List({ items }: { items: ReactNode[] }) {
  return (
    <ul className="list-disc space-y-1.5 pl-5 marker:text-(--km-primary)">
      {items.map((item, index) => (
        <li key={index}>{item}</li>
      ))}
    </ul>
  );
}

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <PageHead
        eyebrow="Privacy"
        title="Privacy policy"
        sub="PataKaribu handles phone numbers, delivery addresses, marketplace posts, pharmacy requests and rider location. This page explains what we collect, why, who sees it and how long we keep it."
      />
      <p className="mt-3 text-xs font-semibold text-faint">Last updated {LAST_UPDATED}</p>

      <div className="mt-7 rounded-(--radius-lg) border border-edge bg-surface p-4 text-sm leading-relaxed text-quiet">
        <p className="flex items-start gap-2.5">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-(--km-primary)" />
          <span>
            The short version: we collect what is needed to run a local order, listing or
            pharmacy request. We do not sell your data, we do not run advertising trackers,
            and we delete prescription photos{" "}
            <strong className="text-body">{PRESCRIPTION_IMAGE_RETENTION_DAYS} days</strong>{" "}
            after the request.
          </span>
        </p>
      </div>

      <div className="mt-8 space-y-7">
        <Section id="who-we-are" title="Who we are">
          <p>
            PataKaribu is a Kenyan neighbourhood marketplace operated from Nairobi. For the
            purposes of the Kenya Data Protection Act, 2019, PataKaribu is the data controller
            for the account, order, listing and pharmacy data described here.
          </p>
        </Section>

        <Section id="what-we-collect" title="What we collect">
          <List
            items={[
              <>
                <strong className="text-body">Account details:</strong> your name, phone
                number, email address, password (stored by Supabase Auth, never in plain text),
                role and chosen zone.
              </>,
              <>
                <strong className="text-body">Order details:</strong> the store, items,
                delivery address, your phone number, the payment confirmation code you enter
                and the order status.
              </>,
              <>
                <strong className="text-body">Marketplace and housing posts:</strong> the
                title, description, price or rent, photos, your seller or landlord name and the
                phone number you choose to show buyers.
              </>,
              <>
                <strong className="text-body">Pharmacy requests:</strong> your name, phone
                number, the symptoms you describe and, for a prescription request, a photo of
                the prescription.
              </>,
              <>
                <strong className="text-body">Rider location:</strong> while a rider turns on
                “Share location”, the app sends the last known latitude and longitude to
                PataKaribu so the customer can follow an active delivery.
              </>,
              <>
                <strong className="text-body">Technical data:</strong> your IP address for
                rate limiting and abuse prevention, plus basic request information in our
                security logs.
              </>,
            ]}
          />
        </Section>

        <Section id="why-we-use-it" title="Why we use it">
          <List
            items={[
              "To create and secure your account and sign you in.",
              "To pass an order, delivery address and payment confirmation to the store and rider who fulfil it.",
              "To show marketplace, service and housing posts to people in the right zone.",
              "To let a pharmacist review and respond to a consultation or prescription request.",
              "To prevent fraud, spam, credential stuffing and abuse, and to keep the service available.",
              "To meet tax, accounting and legal record-keeping duties.",
            ]}
          />
          <p>
            We rely on the contract we have with you for account and order data, our legitimate
            interest in keeping the service safe, and your consent for health data and live
            rider location. You can withdraw consent at any time, though some features then
            stop working.
          </p>
        </Section>

        <Section id="sensitive-data" title="Health data and location">
          <p>
            A prescription photo and the symptoms you type are sensitive health data. They are
            visible only to the pharmacy you chose and to PataKaribu staff who support that
            pharmacy. We do not use them for advertising or share them with anyone else.
          </p>
          <p>
            Prescription photos and free-text symptom notes are removed from our database{" "}
            <strong className="text-body">{PRESCRIPTION_IMAGE_RETENTION_DAYS} days</strong>{" "}
            after the request. The remaining consultation record is kept for up to{" "}
            <strong className="text-body">{CONSULTATION_RETENTION_DAYS} days</strong> and then
            deleted unless it is linked to an order that must be retained.
          </p>
          <p>
            Rider location is shared only while the rider keeps the toggle on. We store only
            the latest position, not a permanent history, and it is overwritten on each update.
          </p>
        </Section>

        <Section id="sharing" title="Who we share it with">
          <List
            items={[
              <>
                <strong className="text-body">The store and rider</strong> that fulfil your
                order receive the details needed to deliver it: your name, phone, address,
                order items and payment confirmation.
              </>,
              <>
                <strong className="text-body">The pharmacy</strong> you choose receives your
                consultation details and prescription photo.
              </>,
              <>
                <strong className="text-body">Service providers</strong> process data on our
                behalf: Supabase (database, authentication and file storage), Vercel (hosting),
                Resend (verification and password-reset email), and OpenStreetMap (map tiles).
                They are not allowed to use your data for their own marketing.
              </>,
              <>
                <strong className="text-body">Authorities</strong> where the law requires it,
                or where we need to investigate fraud or a serious safety issue.
              </>,
            ]}
          />
          <p>We do not sell personal data.</p>
        </Section>

        <Section id="cookies" title="Cookies and local storage">
          <p>
            We use a small number of first-party cookies and browser storage. There are no
            advertising cookies or third-party tracking pixels.
          </p>
          <List
            items={[
              <>
                <strong className="text-body">km_user</strong> — your signed-in session. It is
                HttpOnly, Secure in production and SameSite=Lax.
              </>,
              <>
                <strong className="text-body">sb-*-auth-token</strong> — Supabase&apos;s auth
                session. We also set it HttpOnly so page scripts cannot read it.
              </>,
              <>
                <strong className="text-body">km_visitor</strong> — a random anonymous id used
                to rotate homepage deals fairly. It is not linked to your account.
              </>,
              <>
                <strong className="text-body">km_zone_slug</strong> and{" "}
                <strong className="text-body">km_view</strong> — remember the zone you picked
                and, for staff, which view you are using.
              </>,
              <>
                <strong className="text-body">Browser storage</strong> — the cart, wishlist,
                theme, language and zone are kept in your browser so the site works between
                visits. You can clear them from your browser settings at any time.
              </>,
            ]}
          />
        </Section>

        <Section id="retention" title="How long we keep it">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-edge text-[11px] uppercase tracking-wider text-faint">
                  <th className="py-2 pr-4 font-extrabold">Data</th>
                  <th className="py-2 font-extrabold">Retention</th>
                </tr>
              </thead>
              <tbody className="text-quiet">
                <tr className="border-b border-edge/70">
                  <td className="py-2.5 pr-4 font-semibold text-body">Account profile</td>
                  <td className="py-2.5">While your account is open.</td>
                </tr>
                <tr className="border-b border-edge/70">
                  <td className="py-2.5 pr-4 font-semibold text-body">Orders and payment records</td>
                  <td className="py-2.5">Up to 7 years where needed for tax and disputes.</td>
                </tr>
                <tr className="border-b border-edge/70">
                  <td className="py-2.5 pr-4 font-semibold text-body">Marketplace and housing posts</td>
                  <td className="py-2.5">While live, then removed when you delete them.</td>
                </tr>
                <tr className="border-b border-edge/70">
                  <td className="py-2.5 pr-4 font-semibold text-body">Prescription photo and symptoms</td>
                  <td className="py-2.5">{PRESCRIPTION_IMAGE_RETENTION_DAYS} days.</td>
                </tr>
                <tr className="border-b border-edge/70">
                  <td className="py-2.5 pr-4 font-semibold text-body">Pharmacy consultation record</td>
                  <td className="py-2.5">{CONSULTATION_RETENTION_DAYS} days, unless linked to an order.</td>
                </tr>
                <tr>
                  <td className="py-2.5 pr-4 font-semibold text-body">Security and rate-limit logs</td>
                  <td className="py-2.5">About 7 days.</td>
                </tr>
              </tbody>
            </table>
          </div>
        </Section>

        <Section id="rights" title="Your rights">
          <p>Under the Kenya Data Protection Act you can ask us to:</p>
          <List
            items={[
              "confirm what personal data we hold about you and give you a copy;",
              "correct information that is wrong or out of date;",
              "delete your account and the data we no longer need;",
              "stop using your data for a particular purpose, including health data or location;",
              "port your data to another service where that is technically possible.",
            ]}
          />
          <p>
            Some records, such as completed order or tax records, must be kept for a set
            period even after you close your account. We will explain what we cannot delete and
            why.
          </p>
          <p>
            If you are not satisfied with our response, you can complain to the Office of the
            Data Protection Commissioner (ODPC) in Kenya.
          </p>
        </Section>

        <Section id="security" title="How we protect it">
          <List
            items={[
              "Passwords are hashed with scrypt, and admin accounts can use TOTP two-factor authentication.",
              "Session cookies are signed, HttpOnly and Secure in production.",
              "Traffic is served over HTTPS with HSTS, and the database connection verifies the Supabase certificate.",
              "State-changing API calls require a same-origin request, and sensitive routes are rate-limited.",
              "Uploaded prescription images are checked to be real JPG, PNG or WebP files before they are stored.",
            ]}
          />
        </Section>

        <Section id="children" title="Children">
          <p>
            PataKaribu is not intended for children under 18. If you believe a child has given
            us personal data, contact us and we will remove it.
          </p>
        </Section>

        <Section id="changes" title="Changes to this policy">
          <p>
            We will update this page when our data practices change and change the date at the
            top. If a change materially affects your rights, we will tell you in the app or by
            email before it takes effect.
          </p>
        </Section>

        <Section id="contact" title="Contact us">
          <p>
            For a privacy request or question, email{" "}
            <a
              href="mailto:privacy@patakaribu.co.ke"
              className="font-bold text-(--km-primary) underline decoration-(--km-primary)/30 underline-offset-2"
            >
              privacy@patakaribu.co.ke
            </a>{" "}
            with “Privacy request” in the subject, or use the WhatsApp button in the footer.
            Tell us which phone number or email your account uses so we can find the right
            record.
          </p>
          <div className="flex flex-wrap gap-3 pt-1">
            <a
              href="mailto:privacy@patakaribu.co.ke"
              className="tap inline-flex items-center gap-2 rounded-full bg-(--km-primary) px-4 py-2.5 text-sm font-bold text-white"
            >
              <Mail className="h-4 w-4" /> Email privacy
            </a>
            <Link
              href="/about-patakaribu"
              className="tap inline-flex items-center gap-2 rounded-full border border-edge bg-surface px-4 py-2.5 text-sm font-bold text-body"
            >
              <LockKeyhole className="h-4 w-4" /> About PataKaribu
            </Link>
          </div>
        </Section>
      </div>
    </div>
  );
}
