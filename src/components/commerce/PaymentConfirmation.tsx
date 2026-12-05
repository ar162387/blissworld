"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/remote";
import { useCommerce } from "@/lib/demo-store";
import { checkoutAttempt, saveCheckoutAttempt } from "@/lib/checkout-attempt";
import { money } from "@/data/pricing";
import { trackPurchaseOnce } from "@/lib/track";

type Receipt = {
  id: string;
  status: "pending" | "paid" | "failed" | "refunded";
  total: number;
  attempt: string;
};

export function PaymentConfirmation({ session }: { session: string }) {
  const [receipt, setReceipt] = useState<Receipt>();
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function check(remaining: number) {
      try {
        const result: Receipt = await api("/api/checkout/status", {
          method: "POST",
          body: JSON.stringify({ session }),
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        setReceipt(result);
        if (result.status === "pending" && remaining > 0)
          timer = setTimeout(() => void check(remaining - 1), 3000);
        if (result.status === "paid") {
          const saved = checkoutAttempt();
          const lines =
            saved?.requestId === result.attempt
              ? (saved.summary?.lines ?? [])
              : [];
          trackPurchaseOnce({
            orderId: result.id,
            value: result.total / 100,
            items: lines.map((l) => ({
              id: l.productId,
              name: l.name,
              price: l.price / 100,
              quantity: l.quantity,
              category: l.categoryId,
              variant: l.sku,
            })),
          });
        }
        if (result.status === "paid" || result.status === "refunded") {
          await useCommerce.getState().hydrate();
          if (!controller.signal.aborted)
            useCommerce.getState().finishCheckout(result.attempt);
        }
        if (
          result.status === "failed" &&
          checkoutAttempt()?.requestId === result.attempt
        ) {
          saveCheckoutAttempt(null);
          void useCommerce
            .getState()
            .refresh()
            .catch(() => {});
        }
      } catch (failure) {
        if (!controller.signal.aborted)
          setError(
            failure instanceof Error
              ? failure.message
              : "Payment status is unavailable.",
          );
      }
    }
    if (session) void check(3);
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [session, retry]);

  const status = receipt?.status;
  return (
    <section className="checkout-confirmation">
      <h1>
        {status === "paid"
          ? "Your order is confirmed."
          : status === "refunded"
            ? "Your payment was refunded."
            : status === "failed"
              ? "This checkout has closed."
              : error || !session
                ? "We couldn’t confirm your payment."
                : "Checking your payment…"}
      </h1>
      {receipt && status !== "failed" && (
        <p role="status">
          Order <strong>{receipt.id}</strong>
          {status === "paid" && ` · ${money(receipt.total)} paid`}
        </p>
      )}
      {status === "pending" && (
        <p>
          We’ll confirm your order once Stripe confirms the payment. You can
          check the status again here.
        </p>
      )}
      {error && <p role="alert">{error}</p>}
      {(status === "pending" || error) && session && (
        <button
          className="button dark"
          onClick={() => {
            setError("");
            setRetry((value) => value + 1);
          }}
        >
          Check payment status
        </button>
      )}
      <Link
        href={status === "failed" ? "/checkout" : "/catalogue"}
        className="text-link"
      >
        {status === "failed" ? "Return to checkout" : "Continue shopping"}
      </Link>
    </section>
  );
}
