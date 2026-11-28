import Link from "next/link";
import { ArrowRight, BadgeCheck, Bike, Search, Store } from "lucide-react";
import { JsonLd } from "@/components/seo/JsonLd";
import { Badge, Card, PageHead } from "@/components/ui";
import { faqJsonLd, pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "PataKaribu, the local marketplace for Kenya's neighbourhoods",
  description:
    "PataKaribu connects neighbours to verified shops, hot deals, marketplace sellers, local services and houses for rent in their own zone. Browse locally and pay the store directly.",
  path: "/about-patakaribu",
});

const waysToUse = [
  {
    href: "/stores",
    label: "Shop nearby",
    copy: "Browse verified stores in your zone and order groceries, meals, water or medicine for delivery.",
    icon: Store,
  },
  {
    href: "/deals",
    label: "Find hot deals",
    copy: "See the best current offers from local shops, grouped by store so you can shop with confidence.",
    icon: BadgeCheck,
  },
  {
    href: "/marketplace",
    label: "Buy and sell",
    copy: "Post an item or find something from a neighbour, with the same zone-first discovery as the shops.",
    icon: Search,
  },
  {
    href: "/services",
    label: "Book services",
    copy: "Find plumbers, cooks, salons and other trusted local providers without leaving your area.",
    icon: BadgeCheck,
  },
  {
    href: "/housing",
    label: "Find a house",
    copy: "Browse verified houses for rent and move through the listing details with a clear process.",
    icon: Bike,
  },
];

const steps = [
  {
    title: "Choose your zone",
    copy: "Pick the town or zone you live in. Everything on PataKaribu is organised around that local area.",
  },
  {
    title: "Browse local options",
    copy: "Compare stores, deals, listings, services and houses from people and businesses near you.",
  },
  {
    title: "Pay the store directly",
    copy: "At checkout you send your full name, phone, address and payment confirmation code to the store.",
  },
  {
    title: "Get a rider handoff",
    copy: "The store verifies payment, then a boda rider delivers your order with a secured handoff.",
  },
];

const faqs = [
  {
    question: "What is PataKaribu?",
    answer:
      "PataKaribu is a Kenyan neighbourhood marketplace. It helps people find verified shops, hot deals, marketplace listings, local services and houses for rent in their zone, then get orders delivered by boda riders.",
  },
  {
    question: "Where is PataKaribu available?",
    answer:
      "PataKaribu is organised by town or zone. Choose your zone on the site to see the stores and listings closest to you.",
  },
  {
    question: "Do I need an account to order on PataKaribu?",
    answer:
      "Yes. PataKaribu uses account-only checkout so orders, payment confirmations and delivery handoff stay tied to your phone number.",
  },
  {
    question: "How do vendors get paid on PataKaribu?",
    answer:
      "Customers pay the store directly by till, paybill or bank transfer and share the confirmation code when they place the order. The store checks that payment before accepting the order.",
  },
  {
    question: "Is PataKaribu the same as Pata Karibu?",
    answer:
      "PataKaribu is the official brand name, written as one word with a capital K. Pata Karibu is only how people sometimes type it into search.",
  },
];

export default function AboutPataKaribuPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <JsonLd value={faqJsonLd(faqs)} />

      <PageHead
        eyebrow="About PataKaribu"
        title="PataKaribu is your neighbourhood marketplace"
        sub="PataKaribu brings local shopping, selling, services and housing into one place. You choose your zone, deal with nearby businesses directly, and get what you need delivered or arranged without a long search across town."
      />

      <section className="mt-10" aria-labelledby="what-you-can-do">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-edge pb-4">
          <div>
            <p className="eyebrow">One place, local first</p>
            <h2 id="what-you-can-do" className="font-display mt-1 text-2xl font-extrabold tracking-tight">
              What you can do on PataKaribu
            </h2>
          </div>
          <Badge tone="brand">PataKaribu zone</Badge>
        </div>

        <div className="mt-5 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {waysToUse.map(({ href, label, copy, icon: Icon }) => (
            <Link key={href} href={href} className="card card-hover tap group p-4">
              <span className="flex h-10 w-10 items-center justify-center rounded-(--radius-sm) bg-(--km-primary)/10 text-(--km-primary)">
                <Icon className="h-5 w-5" />
              </span>
              <span className="mt-3 block text-sm font-extrabold">{label}</span>
              <span className="mt-1 block text-xs leading-relaxed text-quiet">{copy}</span>
              <span className="mt-3 inline-flex items-center gap-1 text-[11px] font-bold text-quiet">
                Open {label.toLowerCase()} <ArrowRight className="h-3 w-3 transition group-hover:translate-x-0.5" />
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section className="mt-12" aria-labelledby="how-it-works">
        <div className="border-b border-edge pb-4">
          <p className="eyebrow">Simple by design</p>
          <h2 id="how-it-works" className="font-display mt-1 text-2xl font-extrabold tracking-tight">
            How PataKaribu works
          </h2>
        </div>
        <ol className="mt-5 grid gap-3.5 sm:grid-cols-2">
          {steps.map((step, index) => (
            <Card key={step.title} as="li" className="p-4">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-quiet">
                Step {index + 1}
              </span>
              <h3 className="mt-1 text-sm font-extrabold">{step.title}</h3>
              <p className="mt-1 text-xs leading-relaxed text-quiet">{step.copy}</p>
            </Card>
          ))}
        </ol>
      </section>

      <section className="mt-12" aria-labelledby="questions">
        <div className="border-b border-edge pb-4">
          <p className="eyebrow">Good to know</p>
          <h2 id="questions" className="font-display mt-1 text-2xl font-extrabold tracking-tight">
            PataKaribu questions
          </h2>
        </div>
        <div className="mt-5 divide-y divide-edge">
          {faqs.map((faq) => (
            <details key={faq.question} className="group py-4">
              <summary className="cursor-pointer list-none text-sm font-extrabold marker:hidden">
                {faq.question}
              </summary>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-quiet">{faq.answer}</p>
            </details>
          ))}
        </div>
      </section>

      <div className="mt-12 flex flex-wrap gap-3">
        <Link
          href="/stores"
          className="tap inline-flex items-center gap-2 rounded-full bg-(--km-primary) px-5 py-3 text-sm font-bold text-white"
        >
          Browse stores near you <ArrowRight className="h-4 w-4" />
        </Link>
        <Link
          href="/catalogue"
          className="tap inline-flex items-center gap-2 rounded-full border border-edge bg-surface px-5 py-3 text-sm font-bold text-body"
        >
          See the full catalogue
        </Link>
      </div>
    </div>
  );
}
