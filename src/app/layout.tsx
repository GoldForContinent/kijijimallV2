import type { Metadata, Viewport } from "next";
import type { CSSProperties, ReactNode } from "react";
import { Sora, Inter } from "next/font/google";
import "./globals.css";
import { getSettings, themeVars } from "@/lib/settings";
import { getSessionWithData, inactivityLimitMs } from "@/lib/session";
import { getAdminViewMode } from "@/lib/adminView";
import { db } from "@/db";
import { zones } from "@/db/schema";
import { eq } from "drizzle-orm";
import { CartProvider } from "@/components/cart/CartContext";
import { CartDrawer } from "@/components/cart/CartDrawer";
import { WishlistProvider } from "@/components/wishlist/WishlistContext";
import { WishlistToast } from "@/components/wishlist/WishlistToast";
import { Header, BottomNav } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { themeScript } from "@/components/ThemeToggle";
import { OfflineBanner } from "@/components/OfflineBanner";
import { SessionGuard } from "@/components/SessionGuard";
import { JsonLd } from "@/components/seo/JsonLd";
import {
  DEFAULT_DESCRIPTION,
  organizationJsonLd,
  siteOrigin,
  websiteJsonLd,
} from "@/lib/seo";

const sora = Sora({ subsets: ["latin"], variable: "--font-sora", weight: ["400", "500", "600", "700", "800"] });
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", weight: ["400", "500", "600", "700"] });

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSettings();
  const title = `${s.siteName} · ${s.tagline}`;
  return {
    metadataBase: new URL(siteOrigin(process.env.NEXT_PUBLIC_SITE_URL)),
    title: { default: title, template: `%s · ${s.siteName}` },
    description: DEFAULT_DESCRIPTION,
    applicationName: s.siteName,
    alternates: { canonical: "/" },
    icons: { icon: "/icons/patakaribufavicon.png" },
    manifest: "/manifest.json",
    other: {
      "google-site-verification": "lydGZa2xTHWRoylcxbWqnk_qKxU_8lGV-iFS7IVeKQY",
    },
    openGraph: {
      title,
      description: DEFAULT_DESCRIPTION,
      url: "/",
      siteName: s.siteName,
      locale: "en_KE",
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description: DEFAULT_DESCRIPTION,
    },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        "max-image-preview": "large",
        "max-snippet": -1,
        "max-video-preview": -1,
      },
    },
  };
}

export const viewport: Viewport = {
  themeColor: "#0F1613",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const [settings, sessionData, zoneRows, adminView] = await Promise.all([
    getSettings(),
    getSessionWithData(),
    db.select().from(zones).where(eq(zones.isActive, true)).$dynamic(),
    getAdminViewMode(),
  ]);
  const user = sessionData?.user ?? null;

  /* An admin can switch into a customer or rider view to test the full
     experience. Only admins have this switch; for everyone else the view is
     irrelevant and the real role decides the chrome. */
  const effectiveView = user?.role === "admin" ? adminView : "admin";
  const showStorefrontChrome = !user || (user.role === "admin" ? effectiveView === "customer" : user.role === "customer" || user.role === "vendor" || user.role === "landlord");
  const inactivityMs = sessionData ? inactivityLimitMs(sessionData.user.role, sessionData.session.remember) : 0;

  return (
    <html lang="en" className={`${sora.variable} ${inter.variable}`} style={themeVars(settings) as CSSProperties}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <JsonLd value={[organizationJsonLd(), websiteJsonLd()]} />
      </head>
      <body className="font-body min-h-screen bg-surface2 text-body antialiased">
        <CartProvider>
          <WishlistProvider>
            <Header
              siteName={settings.siteName}
              nav={settings.nav}
              zones={zoneRows.map((z) => ({ id: z.id, name: z.name, slug: z.slug }))}
              user={user ? { id: user.id, name: user.name, role: user.role } : null}
              adminView={user?.role === "admin" ? effectiveView : undefined}
            />
            <main className={showStorefrontChrome ? "pb-[84px] md:pb-16" : ""}>{children}</main>
            {showStorefrontChrome && (
              <Footer
                siteName={settings.siteName}
                tagline={settings.tagline}
                whatsapp={settings.whatsapp}
                nav={settings.nav}
                footerNote={settings.footerNote}
              />
            )}
            {showStorefrontChrome && (
              <BottomNav
                user={user ? { id: user.id, name: user.name, role: user.role } : null}
                adminView={user?.role === "admin" ? effectiveView : undefined}
              />
            )}
            {showStorefrontChrome && <CartDrawer />}
            {showStorefrontChrome && <WishlistToast />}
            <OfflineBanner />
            {user && inactivityMs > 0 && <SessionGuard inactivityMs={inactivityMs} />}
          </WishlistProvider>
        </CartProvider>
      </body>
    </html>
  );
}
