import type { Metadata } from "next";
import { StoreLink as Link } from "@/components/StoreLink";
import { PublicContact, SupportPage } from "@/components/support/SupportPage";
import { storeSupport } from "@/lib/support";

export const metadata: Metadata = {
  title: "Terms & Conditions",
  description:
    "Terms for ordering from MarvDeluxe, including payment, delivery, cancellations and customer support.",
  alternates: { canonical: "https://marvdeluxe.com/terms" },
};

export default function TermsPage() {
  return (
    <SupportPage
      title="Terms & conditions"
      intro="These terms apply to orders placed on marvdeluxe.com."
    >
      <section>
        <h2>Who you buy from</h2>
        <p>
          MarvDeluxe is operated by {storeSupport.company}. You can contact us
          about your order or make a complaint using the details below.
        </p>
        <PublicContact showAddress />
      </section>
      <section>
        <h2>Products and ordering</h2>
        <p>
          Check the product, colour, size, quantity and delivery details before
          paying. Product pages show the options available and orders depend on
          stock. If we cannot fulfil an item you paid for, we will contact you
          and refund the amount due.
        </p>
      </section>
      <section>
        <h2>Prices and payment</h2>
        <p>
          Prices on the site are shown in pounds sterling. Before you confirm
          payment, checkout shows the item prices, applicable discounts,
          delivery charge and total. Card payments are handled by Stripe. The
          payment methods available for your order appear at Stripe Checkout.
        </p>
      </section>
      <section>
        <h2>Delivery</h2>
        <p>
          Select your country for available delivery options and charges. Some
          orders need a quote before payment. International orders may also
          incur local import charges. See our{" "}
          <Link href="/delivery">delivery information</Link>.
        </p>
      </section>
      <section>
        <h2>Cancellation, returns and refunds</h2>
        <p>
          Read our <Link href="/returns">returns and refunds policy</Link> for
          the UK online cancellation period, the cancellation template, and what
          to do if an item arrives damaged, faulty, incorrect or different from
          its description. Your statutory consumer rights apply.
        </p>
      </section>
      <section>
        <h2>Customer information</h2>
        <p>
          Our <Link href="/privacy">privacy information</Link> explains how we
          use information about your order and customer support requests.
        </p>
      </section>
    </SupportPage>
  );
}
