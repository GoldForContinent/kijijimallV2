"use client";

import Link from "next/link";
import {
  MessageCircle,
  ShieldCheck,
  Bike,
  Store,
  Tag,
  Home as HomeIcon,
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { Logo } from "./Logo";
import type { NavItem } from "@/lib/settings";
import { useState } from "react";

export function Footer({
  siteName,
  tagline,
  whatsapp,
  footerNote,
}: {
  siteName: string;
  tagline: string;
  whatsapp: string;
  nav: NavItem[];
  footerNote: string;
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const essentialLinks = [
    { href: "/stores", label: "Stores near you" },
    { href: "/deals", label: "Hot deals" },
    { href: "/services", label: "Services" },
    { href: "/marketplace", label: "Buy & sell" },
    { href: "/housing", label: "Verified houses" },
    { href: "/about-patakaribu", label: "About PataKaribu" },
    { href: "/privacy", label: "Privacy policy" },
    { href: "/login", label: "Open your store" },
  ];

  return (
    <footer className="relative overflow-hidden bg-ink text-white/75">
      {/* warm wash */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-40"
        style={{
          background:
            "radial-gradient(90% 120% at 8% 0%, color-mix(in srgb, var(--km-primary) 30%, transparent), transparent 58%), radial-gradient(70% 100% at 100% 100%, color-mix(in srgb, var(--km-accent) 22%, transparent), transparent 55%)",
        }}
      />
      <div className="relative mx-auto px-4 py-10 sm:py-14">

        {/* ============ MOBILE: slim footer ============ */}
        <div className="md:hidden">
          <div className="flex items-center justify-between gap-4 mb-8">
            <div className="flex items-center gap-2">
              <Logo light />
            </div>
            <button
              onClick={() => setMobileMenuOpen((o) => !o)}
              className="tap p-2 rounded-full border border-white/10 text-white/80 hover:bg-white/10 transition"
              aria-label="Open footer links"
            >
              {mobileMenuOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
            </button>
          </div>

          {/* WhatsApp CTA on mobile */}
          <a
            href={`https://wa.me/${whatsapp}`}
            target="_blank"
            rel="noreferrer"
            className="tap inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-bold text-white shadow-md transition hover:brightness-110"
            style={{ background: "var(--km-accent)" }}
          >
            <MessageCircle className="h-4 w-4" /> WhatsApp us
          </a>

          {/* Compact essential links - collapsible */}
          {mobileMenuOpen && (
            <div className="mt-6 space-y-3 border-t border-white/10 pt-6">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-white/40">More</p>
              {essentialLinks.map((l) => (
                <FooterLink key={l.href} href={l.href} label={l.label} />
              ))}
              <div className="mt-4 rounded-(--radius-md) bg-white/[0.04] p-3 text-xs text-white/55 ring-1 ring-inset ring-white/10 flex items-start gap-3">
                <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0" style={{ color: "var(--km-primary)" }} />
                <p className="leading-relaxed">{footerNote}</p>
              </div>
            </div>
          )}
        </div>

        {/* ============ DESKTOP: full footer ============ */}
        <div className="hidden md:block">
          <div className="grid max-w-6xl gap-10 grid-cols-2 lg:grid-cols-4">
            <div>
              <Logo light />
              <p className="mt-3.5 max-w-xs text-sm leading-relaxed text-white/55">{tagline}</p>
              <a
                href={`https://wa.me/${whatsapp}`}
                target="_blank"
                rel="noreferrer"
                className="tap mt-5 inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-bold text-white shadow-md transition hover:brightness-110"
                style={{ background: "var(--km-accent)" }}
              >
                <MessageCircle className="h-4 w-4" /> WhatsApp us
              </a>
            </div>

            <div>
              <p className="font-display text-[11px] font-extrabold uppercase tracking-[0.16em] text-white/40">Shop</p>
              <ul className="mt-4 space-y-2.5 text-sm">
                <li><FooterLink href="/stores">Stores near you</FooterLink></li>
                <li><FooterLink href="/deals">Hot deals</FooterLink></li>
                <li><FooterLink href="/services">Services near you</FooterLink></li>
                <li><FooterLink href="/store/rafiki-water">Book water</FooterLink></li>
                <li><FooterLink href="/search?type=minimart">Minimarts</FooterLink></li>
                <li><FooterLink href="/search?type=restaurant">Restaurants</FooterLink></li>
              </ul>
            </div>

            <div>
              <p className="font-display text-[11px] font-extrabold uppercase tracking-[0.16em] text-white/40">Community</p>
              <ul className="mt-4 space-y-2.5 text-sm">
                <li className="flex items-center gap-2.5"><Tag className="h-3.5 w-3.5 text-white/35" /><FooterLink href="/marketplace">Buy and sell</FooterLink></li>
                <li className="flex items-center gap-2.5"><HomeIcon className="h-3.5 w-3.5 text-white/35" /><FooterLink href="/housing">Verified houses</FooterLink></li>
                <li className="flex items-center gap-2.5"><Store className="h-3.5 w-3.5 text-white/35" /><FooterLink href="/login">Open your store</FooterLink></li>
                <li><FooterLink href="/about-patakaribu">About PataKaribu</FooterLink></li>
                <li><FooterLink href="/privacy">Privacy policy</FooterLink></li>
                <li className="flex items-center gap-2.5"><Bike className="h-3.5 w-3.5 text-white/35" /><span>Boda delivery network</span></li>
              </ul>
            </div>

            <div>
              <p className="font-display text-[11px] font-extrabold uppercase tracking-[0.16em] text-white/40">Trust & safety</p>
              <div className="mt-4 flex items-start gap-3 rounded-(--radius-md) bg-white/[0.04] p-4 text-sm ring-1 ring-inset ring-white/10">
                <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0" style={{ color: "var(--km-primary)" }} />
                <p className="leading-relaxed text-white/55">{footerNote}</p>
              </div>
            </div>
          </div>

          <div className="relative border-t border-white/10 mt-14">
            <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 py-5 text-xs text-white/40 sm:flex-row">
              <span>© {new Date().getFullYear()} {siteName}. Built for the mtaani.</span>
              <span className="flex items-center gap-1.5">
                Built as an installable PWA <ArrowUpRight className="h-3 w-3" />
              </span>
            </div>
          </div>
        </div>
      </div>
      {/* mobile copyright bar */}
      <div className="md:hidden">
        <div className="border-t border-white/10 px-4 py-5 text-xs text-white/40 text-center">
          <span>© {new Date().getFullYear()} {siteName}. Built for the mtaani.</span>
        </div>
      </div>
    </footer>
  );
}

function FooterLink({
  href,
  children,
  label,
}: {
  href: string;
  children?: React.ReactNode;
  label?: string;
}) {
  return (
    <Link
      href={href}
      className="text-white/75 transition hover:text-white block py-1"
    >
      {children ?? label}
    </Link>
  );
}
