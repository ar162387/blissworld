import type { Metadata } from "next";
import { PublicContact, SupportPage } from "@/components/support/SupportPage";

export const metadata: Metadata = {
  title: "Privacy Information",
  description:
    "How MarvDeluxe uses information for online orders, payments, delivery and customer support.",
  alternates: { canonical: "https://marvdeluxe.com/privacy" },
};

export default function PrivacyPage() {
  return (
    <SupportPage
      title="Privacy information"
      intro="How MARVDELUXE GATEWAY LTD uses your order and customer support information."
    >
      <section>
        <h2>Orders, delivery and customer support</h2>
        <p>
          When you shop or ask for help, we use information such as your contact
          details, delivery address, order reference, order items and the
          details you share with us. We use it to arrange delivery, handle
          returns, and respond to you. The return form asks for your order email
          and reference so we can find your purchase and reply.
        </p>
        <p>
          We use this information to carry out our contract with you, meet legal
          obligations such as applicable consumer and record-keeping
          requirements, and pursue our legitimate interests in handling support
          queries and protecting the store from misuse.
        </p>
      </section>
      <section>
        <h2>Business community registration</h2>
        <p>When you send a club registration, we receive the contact details and business interests you choose to share to respond to your enquiry and organise community activities. The page prepares an application on your device; it does not store your form entry on our website. If you choose to send it by email or WhatsApp, the relevant messaging provider will process that message. Optional email marketing updates are separate from registration, and you can withdraw your consent by contacting us or opting out of an update.</p>
      </section>
      <section>
        <h2>Payment and service providers</h2>
        <p>
          Stripe collects payment details on its checkout page. MarvDeluxe uses
          payment status, order totals and order references to manage purchases
          and refunds. We use hosting and database providers to run the site and
          store order and support records. Delivery and customs providers
          receive the information needed to deliver your order. This may include
          your delivery phone number so the courier can contact you about your
          parcel.
        </p>
      </section>
      <section>
        <h2>How long we keep information</h2>
        <p>
          We determine retention based on the time needed to fulfil orders,
          handle support requests and disputes, and meet applicable accounting
          and legal record-keeping obligations.
        </p>
      </section>
      <section id="cookies">
        <h2>Cookies and browser storage</h2>
        <p>
          MarvDeluxe uses browser storage to remember your shopping bag and
          selected delivery country, and session storage to resume an unfinished
          checkout in the same tab. The owner workspace uses sign-in cookies to
          maintain its session. Clearing site data can empty your bag or sign
          you out.
        </p>
        <p>
          When you proceed to payment, Stripe’s hosted checkout may use its own
          cookies and similar technologies for checkout, payment security and
          services such as Link. See{" "}
          <a href="https://stripe.com/legal/cookies-policy">
            Stripe’s cookie policy
          </a>
          .
        </p>
        <p>
          With your permission only, we use marketing cookies from Meta
          (Facebook and Instagram), TikTok and Google. They tell us which of our
          adverts led to visits and purchases, and help those platforms show our
          adverts to people likely to be interested. They load only after you
          choose “Accept all” in our cookie banner. You can change your choice
          at any time using “Cookie settings” at the bottom of every page.
        </p>
      </section>
      <section>
        <h2>Your rights and how to contact us</h2>
        <p>
          Depending on the circumstances, you can ask for access, correction,
          deletion, restriction or portability of your personal information, or
          object to some uses. You can also{" "}
          <a href="https://ico.org.uk/make-a-complaint/">
            raise a concern with the Information Commissioner’s Office
          </a>
          .
        </p>
        <PublicContact showAddress />
      </section>
    </SupportPage>
  );
}
