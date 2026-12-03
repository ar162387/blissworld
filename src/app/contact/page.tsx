import type { Metadata } from "next";
import { storeSupport } from "@/lib/support";
import { StoreLink as Link } from "@/components/StoreLink";
import { PublicContact, SupportPage } from "@/components/support/SupportPage";

export const metadata: Metadata = {
  title: "Contact & Customer Support",
  description:
    "Contact MarvDeluxe by email or phone for product questions, delivery help and support with an online order.",
  alternates: { canonical: "https://marvdeluxe.com/contact" },
};

export default function ContactPage() {
  return (
    <SupportPage
      title="Contact us"
      intro="Get help choosing a product, checking a delivery or sorting out an order."
    >
      <section>
        <h2>Customer support</h2>
        <PublicContact showAddress />
        <p>
          Support hours are {storeSupport.hours}.{" "}
          <a href={storeSupport.whatsapp}>Message us on WhatsApp</a>.
        </p>
        <p>
          If you’re contacting us about an order, include your order reference
          and the name of the item.
        </p>
      </section>
      <section>
        <h2>Need to return something?</h2>
        <p>
          Read our <Link href="/returns">returns and refunds policy</Link> or{" "}
          <Link href="/returns#return-request">send a return request</Link>.
        </p>
      </section>
    </SupportPage>
  );
}
