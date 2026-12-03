import type { Metadata } from "next";
import { StoreLink as Link } from "@/components/StoreLink";
import { PublicContact, SupportPage } from "@/components/support/SupportPage";
import { ReturnRequestForm } from "@/components/support/ReturnRequestForm";
import { storeSupport } from "@/lib/support";

export const metadata: Metadata = {
  title: "Returns & Refunds",
  description:
    "Find out how to return a MarvDeluxe online order, report a damaged or incorrect item, or request a refund.",
  alternates: { canonical: "https://marvdeluxe.com/returns" },
};

const cancellationTemplate = [
  `To ${storeSupport.company}, ${storeSupport.address}, ${storeSupport.email}`,
  "I am giving notice that I cancel my contract for the following goods:",
  "Goods:",
  "Ordered on / received on:",
  "Name:",
  "Address:",
  "Signature (paper notices only):",
  "Date:",
].join("\n\n");

export default function ReturnsPage() {
  return (
    <SupportPage
      title="Returns & refunds"
      intro="Here’s what to do if there’s a problem with your order or you’ve changed your mind."
    >
      <p>
        <a className="button dark" href="#return-request">
          Start a return request
        </a>
      </p>
      <section>
        <h2>Damaged, faulty, incorrect or not as described</h2>
        <p>
          Tell us which item is affected, what happened and your order
          reference. If you have photos of the item or packaging, keep them in
          case they help us investigate.
        </p>
        <p>
          UK customers can usually reject goods for a refund within 30 days of
          delivery if they’re faulty, damaged on arrival or don’t match the
          order or description. After that, you may be entitled to a repair or
          replacement and, where applicable, a price reduction or refund. We
          cover reasonable return costs for these issues.
        </p>
      </section>
      <section>
        <h2>Changing your mind</h2>
        <p>
          For most UK online purchases, you can cancel without giving a reason.
          Tell us within 14 days of receiving the goods. If a single order
          arrives in separate deliveries, the period starts when the last item
          arrives. You then have 14 days to send the goods back.
        </p>
        <p>
          You can examine the item as you would in a shop. A deduction may apply
          if handling beyond that reduces its value. You cover direct return
          postage for a change-of-mind return where we disclosed that before
          purchase. Your statutory rights also apply to sale items.
        </p>
      </section>
      <section>
        <h2>How to cancel or send goods back</h2>
        <p>
          To cancel an online order,{" "}
          <a href={`mailto:${storeSupport.email}`}>email us</a> or write to the
          business address below with a clear statement that you want to cancel.
          You can use the optional template below. For a problem with an item,
          use the return request form. We’ll confirm where to send the goods and
          any return arrangements. Keep your proof of postage and follow the
          applicable return deadline.
        </p>
        <details className="support-cancellation">
          <summary>Cancellation template</summary>
          <p className="support-template">{cancellationTemplate}</p>
          <p>
            <a
              href={`mailto:${storeSupport.email}?subject=Order%20cancellation&body=${encodeURIComponent(cancellationTemplate)}`}
            >
              Open cancellation email
            </a>
          </p>
        </details>
      </section>
      <section>
        <h2>When we issue refunds</h2>
        <p>
          For a UK change-of-mind cancellation, we refund within 14 days of
          receiving the goods back or receiving proof that you sent them,
          whichever comes first. If you cancel the whole order, we also refund
          the cost of standard outbound delivery. For a valid rejection of
          faulty or incorrectly supplied goods, we issue the refund without
          undue delay and within 14 days of agreeing that you’re entitled to it.
        </p>
        <p>
          We normally refund to your original payment method. Your payment
          provider may take longer to show the refund.
        </p>
      </section>
      <section>
        <h2>International returns</h2>
        <p>
          Contact us before posting an international return so we can confirm
          the destination and any customs paperwork. If duties or import taxes
          were collected locally, contact the organisation that collected them
          about any reclaim. The consumer rights that apply to your purchase
          still apply.
        </p>
        <p>This policy does not affect your statutory rights.</p>
      </section>
      <section id="return-request" className="support-form-panel">
        <h2>Request a return or refund</h2>
        <p>
          Use the email address you used at checkout. We’ll review your request
          and reply with the next steps.
        </p>
        <ReturnRequestForm />
      </section>
      <section>
        <h2>Customer support</h2>
        <PublicContact showAddress />
        <p>
          <Link href="/privacy">How we use your information</Link>
        </p>
      </section>
    </SupportPage>
  );
}
