import type { Metadata } from "next";
import { StoreLink as Link } from "@/components/StoreLink";
import { SupportPage } from "@/components/support/SupportPage";

export const metadata: Metadata = {
  title: "UK & International Delivery",
  description:
    "See how MarvDeluxe calculates UK and international delivery charges, including free UK delivery on qualifying orders.",
  alternates: { canonical: "https://marvdeluxe.com/delivery" },
};

export default function DeliveryPage() {
  return (
    <SupportPage
      title="Delivery"
      intro="Choose your delivery country at checkout to see the options for your basket before you pay."
    >
      <section>
        <h2>UK delivery</h2>
        <p>
          We deliver to England, Scotland, Wales and Northern Ireland. UK
          delivery is free on orders of £100 or more after discounts. For orders
          below £100, the charge depends on the size, weight and number of
          parcels your items need.
        </p>
      </section>
      <section>
        <h2>International delivery</h2>
        <p>
          Your rate depends on the delivery country and how your order needs to
          be packed. International delivery charges apply at every order value.
          If your basket or destination needs a manual quote, you can request
          one at checkout before paying.
        </p>
        <p>
          Destination customs processes can affect delivery. Check any import
          duties, taxes or fees for your destination. Where we collect an
          additional charge, check the checkout summary for the amount.
        </p>
      </section>
      <section>
        <h2>Help with your delivery</h2>
        <p>
          Check your address, country and postcode before you pay. For questions
          about an existing order, <Link href="/contact">contact us</Link> with
          your order reference. If an item arrives damaged or incorrect, see our{" "}
          <Link href="/returns">returns and refunds policy</Link>.
        </p>
      </section>
    </SupportPage>
  );
}
