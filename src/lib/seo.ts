import type { Metadata } from "next";

/** Public, canonical site URL used by sitemap, robots and metadata. */
export const FALLBACK_SITE_ORIGIN = "https://patakaribu.co.ke";
export const SITE_NAME = "PataKaribu";
export const DEFAULT_DESCRIPTION =
  "Shop minimarts, order food, book water, sell near you and find verified houses in your zone. Delivered by trusted boda riders with OTP-secured handoff.";

const INDEXABLE: NonNullable<Metadata["robots"]> = {
  index: true,
  follow: true,
  googleBot: {
    index: true,
    follow: true,
    "max-image-preview": "large",
    "max-snippet": -1,
    "max-video-preview": -1,
  },
};

const NOINDEX: NonNullable<Metadata["robots"]> = {
  index: false,
  follow: false,
};

export function siteOrigin(configured?: string): string {
  const raw = configured?.trim();
  if (raw) {
    try {
      /* www is a redirect host, never a canonical sitemap/metadata host. */
      return new URL(raw).origin.replace("://www.", "://");
    } catch {
      /* fall through to the canonical origin */
    }
  }
  return FALLBACK_SITE_ORIGIN;
}

export function siteUrl(path: string, configured?: string): string {
  return new URL(path, `${siteOrigin(configured)}/`).toString();
}

/** Structured-data images must be absolute, even when stored as site-relative paths. */
export function absoluteImageUrl(image?: string | null): string | undefined {
  if (!image?.trim()) return undefined;
  const value = image.trim();
  return value.startsWith("/") ? siteUrl(value) : value;
}

interface PageMetadataOptions {
  title: string;
  description: string;
  path: string;
  siteName?: string;
  type?: "website" | "article";
  noindex?: boolean;
  /** Put the brand first on pages that answer an exact-brand search. */
  brandFirst?: boolean;
}

/** One canonical, social-ready metadata shape for every public route. */
export function pageMetadata({
  title,
  description,
  path,
  siteName = SITE_NAME,
  type = "website",
  noindex = false,
  brandFirst = false,
}: PageMetadataOptions): Metadata {
  const url = siteUrl(path);
  const alreadyBranded = title.toLowerCase().startsWith(siteName.toLowerCase());
  const fullTitle = alreadyBranded
    ? title
    : brandFirst
      ? `${siteName} · ${title}`
      : `${title} · ${siteName}`;

  return {
    title: { absolute: fullTitle },
    description,
    alternates: { canonical: url },
    openGraph: {
      title: fullTitle,
      description,
      url,
      siteName,
      locale: "en_KE",
      type,
    },
    twitter: {
      card: "summary_large_image",
      title: fullTitle,
      description,
    },
    robots: noindex ? NOINDEX : INDEXABLE,
  };
}

/** Account, checkout and other private surfaces should never be indexed. */
export function privatePageMetadata(title: string): Metadata {
  return {
    title,
    robots: NOINDEX,
  };
}

/** Escape characters that can break out of an inline JSON-LD script tag. */
export function jsonLdScript(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c").replace(/-->/g, "--\\u003e");
}

export function organizationJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: SITE_NAME,
    alternateName: ["Pata Karibu", "PataKaribu Kenya"],
    description:
      "PataKaribu is a Kenyan neighbourhood marketplace for verified stores, hot deals, marketplace listings, local services and houses for rent.",
    url: siteUrl("/"),
    logo: siteUrl("/icons/patakaribufavicon.png"),
    email: "no-reply@patakaribu.co.ke",
  };
}

export function websiteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SITE_NAME,
    url: siteUrl("/"),
    inLanguage: "en-KE",
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${siteUrl("/search")}?q={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  };
}

export function breadcrumbJsonLd(items: Array<{ name: string; path: string }>) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: siteUrl(item.path),
    })),
  };
}

/** FAQ copy must be rendered on the page as well, so the markup stays honest. */
export function faqJsonLd(faqs: Array<{ question: string; answer: string }>) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map(({ question, answer }) => ({
      "@type": "Question",
      name: question,
      acceptedAnswer: {
        "@type": "Answer",
        text: answer,
      },
    })),
  };
}
