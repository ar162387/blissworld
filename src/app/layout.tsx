import type { Metadata } from "next";
import { storefrontMotto } from "@/lib/brand";
import { Suspense } from "react";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import "./globals.css";
import "@/components/store/store.css";
import "@/components/support/support.css";
import { StoreProvider } from "@/components/store/StoreProvider";
import { CartDrawer } from "@/components/commerce/CartDrawer";
import "@/components/commerce/commerce.css";
import { ScrollReveals } from "@/components/ScrollReveals";
import { Pixels } from "@/components/analytics/Pixels";
import { CookieBanner } from "@/components/analytics/CookieBanner";
export const metadata: Metadata = {
  title: {
    default: `MarvDeluxe — ${storefrontMotto}`,
    template: "%s | MarvDeluxe",
  },
  description:
    "Explore the MarvDeluxe world of bags, school essentials, tracksuits and everyday inspirations. Browse the collection and discover your next favourite.",
  icons: { icon: "/images/marvdeluxe-favicon.png" },
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body>
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        <StoreProvider>
          <Suspense fallback={<div style={{ minHeight: 126 }} />}>
            <Header />
          </Suspense>
          {children}
          <Footer />
          <ScrollReveals />
          <CartDrawer />
        </StoreProvider>
        <Suspense fallback={null}>
          <Pixels />
        </Suspense>
        <CookieBanner />
      </body>
    </html>
  );
}
