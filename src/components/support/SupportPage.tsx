import type { ReactNode } from "react";
import { StoreLink as Link } from "@/components/StoreLink";
import { storeSupport } from "@/lib/support";

export function SupportPage({
  title,
  intro,
  children,
}: {
  title: string;
  intro: string;
  children: ReactNode;
}) {
  return (
    <main id="main" className="support-page">
      <header className="support-header">
        <h1>{title}</h1>
        <p>{intro}</p>
        <nav aria-label="Customer care">
          <Link href="/#faqs">FAQs</Link>
          <Link href="/delivery">Delivery</Link>
          <Link href="/returns">Returns & refunds</Link>
          <Link href="/contact">Contact</Link>
        </nav>
      </header>
      <div className="support-content">{children}</div>
    </main>
  );
}

export function PublicContact({
  showAddress = false,
}: {
  showAddress?: boolean;
}) {
  return (
    <address className="support-contact">
      <a href={`mailto:${storeSupport.email}`}>{storeSupport.email}</a>
      <a href={storeSupport.phoneUri}>{storeSupport.phone}</a>
      {showAddress && (
        <span>
          {storeSupport.company}
          <br />
          {storeSupport.address}
          <br />
          Registered in England and Wales, company number{" "}
          {storeSupport.companyNumber}
        </span>
      )}
    </address>
  );
}
