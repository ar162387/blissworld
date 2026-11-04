import type { Metadata } from "next";
import { Suspense } from "react";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import "./globals.css";
import "@/components/store/store.css";
import { StoreProvider } from "@/components/store/StoreProvider";
import { CartDrawer } from "@/components/commerce/CartDrawer";
import "@/components/commerce/commerce.css";
import { ScrollReveals } from "@/components/ScrollReveals";
export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: {
    default: "Blissworld — A little more bliss, every day.",
    template: "%s | Blissworld",
  },
  description:
    "Explore the Blissworld world of bags, school essentials, tracksuits and everyday inspirations. Browse the collection and discover your next favourite.",
  icons: { icon: "/images/monogram-transparent.png" },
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
      </body>
    </html>
  );
}
