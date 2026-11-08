import type { Metadata, Viewport } from "next";
import type { CSSProperties, ReactNode } from "react";
import { Sora, Inter } from "next/font/google";
import "./globals.css";
import { getSettings, themeVars } from "@/lib/settings";
import { getSessionUser } from "@/lib/session";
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

const sora = Sora({ subsets: ["latin"], variable: "--font-sora", weight: ["400", "500", "600", "700", "800"] });
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", weight: ["400", "500", "600", "700"] });

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSettings();
  return {
    title: { default: `${s.siteName} — ${s.tagline}`, template: `%s — ${s.siteName}` },
    description:
      "Shop minimarts, order food, book water, sell near you and find verified houses in your zone. Delivered by trusted boda riders with OTP-secured handoff.",
    icons: { icon: "/icon.svg" },
    manifest: "/manifest.json",
    openGraph: {
      title: `${s.siteName} — ${s.tagline}`,
      description: "Your mtaani, one app.",
      type: "website",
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
  const [settings, user, zoneRows] = await Promise.all([
    getSettings(),
    getSessionUser(),
    db.select().from(zones).where(eq(zones.isActive, true)).$dynamic(),
  ]);

  const isStaff = user?.role === "admin" || user?.role === "rider";

  return (
    <html lang="en" className={`${sora.variable} ${inter.variable}`} style={themeVars(settings) as CSSProperties}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="font-body min-h-screen bg-surface2 text-body antialiased">
        <CartProvider>
          <WishlistProvider>
            <Header
              siteName={settings.siteName}
              nav={settings.nav}
              zones={zoneRows.map((z) => ({ id: z.id, name: z.name, slug: z.slug }))}
              user={user ? { id: user.id, name: user.name, role: user.role } : null}
            />
            <main className={isStaff ? "" : "pb-[84px] md:pb-16"}>{children}</main>
            {!isStaff && (
              <Footer
                siteName={settings.siteName}
                tagline={settings.tagline}
                whatsapp={settings.whatsapp}
                nav={settings.nav}
                footerNote={settings.footerNote}
              />
            )}
            {!isStaff && <BottomNav user={user ? { id: user.id, name: user.name, role: user.role } : null} />}
            {!isStaff && <CartDrawer />}
            {!isStaff && <WishlistToast />}
            <OfflineBanner />
          </WishlistProvider>
        </CartProvider>
      </body>
    </html>
  );
}
