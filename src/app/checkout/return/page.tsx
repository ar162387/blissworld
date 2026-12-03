import { PaymentConfirmation } from "@/components/commerce/PaymentConfirmation";

export const metadata = {
  title: "Payment confirmation",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
} as const;

export default async function CheckoutReturn({
  searchParams,
}: {
  searchParams: Promise<{ session_id?: string }>;
}) {
  const { session_id } = await searchParams;
  return (
    <main id="main">
      <PaymentConfirmation
        session={typeof session_id === "string" ? session_id : ""}
      />
    </main>
  );
}
