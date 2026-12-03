"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { api } from "@/lib/remote";
import { useCommerce } from "@/lib/demo-store";
import {
  checkoutAttempt,
  saveCheckoutAttempt,
  type CheckoutAttempt,
} from "@/lib/checkout-attempt";
import type { CartLine, totals } from "@/lib/commerce";
import { money } from "@/data/pricing";

export function StripeCheckout({
  cart,
  quote,
  attempt,
  setAttempt,
}: {
  cart: CartLine[];
  quote: ReturnType<typeof totals>;
  attempt: CheckoutAttempt | null;
  setAttempt: (attempt: CheckoutAttempt | null) => void;
}) {
  const [busy, setBusy] = useState<"opening" | "closing" | null>(null);
  const [message, setMessage] = useState("");
  const [returned, setReturned] = useState(false);
  const lock = useRef(false);
  const router = useRouter();
  const params = useSearchParams();
  const cancelled = params.get("cancelled") === "1";
  const onlineCheckout = useCommerce((state) => state.onlineCheckout);

  useEffect(() => {
    const restore = () => {
      setAttempt(checkoutAttempt());
      setBusy(null);
      lock.current = false;
    };
    restore();
    window.addEventListener("pageshow", restore);
    return () => window.removeEventListener("pageshow", restore);
  }, [setAttempt]);

  async function start() {
    if (lock.current) return;
    lock.current = true;
    setBusy("opening");
    setMessage("");
    // Reuse the exact attempt after a lost response to avoid a second payment.
    const next = attempt ?? {
      requestId: crypto.randomUUID(),
      created: Math.floor(Date.now() / 1000),
      cart,
      total: quote.total,
      summary: quote,
    };
    saveCheckoutAttempt(next);
    setAttempt(next);
    try {
      const result = await api("/api/orders", {
        method: "POST",
        body: JSON.stringify({
          requestId: next.requestId,
          created: next.created,
          cart: next.cart,
          total: next.total,
          deliveryBand: next.summary?.deliveryQuote?.kind === "parcel"
            ? next.summary.deliveryQuote.band
            : undefined,
          parcelCount: next.summary?.deliveryQuote?.kind === "parcel"
            ? next.summary.deliveryQuote.parcels?.length
            : undefined,
        }),
      });
      if (result.receipt) {
        router.push(
          `/checkout/return?session_id=${encodeURIComponent(result.receipt)}`,
        );
      } else {
        window.location.assign(result.url);
      }
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Could not open payment.",
      );
      lock.current = false;
      setBusy(null);
    }
  }

  async function cancel() {
    if (!attempt || lock.current) return;
    lock.current = true;
    setBusy("closing");
    setMessage("");
    try {
      const result = await api("/api/checkout/cancel", {
        method: "POST",
        body: JSON.stringify({ requestId: attempt.requestId }),
      });
      if (result.receipt) {
        router.push(
          `/checkout/return?session_id=${encodeURIComponent(result.receipt)}`,
        );
        return;
      }
      saveCheckoutAttempt(null);
      setAttempt(null);
      setReturned(true);
      if (cancelled) router.replace("/checkout", { scroll: false });
      await useCommerce
        .getState()
        .refresh()
        .catch(() => {});
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Could not cancel checkout.",
      );
    } finally {
      lock.current = false;
      setBusy(null);
    }
  }

  return (
    <section className="checkout-form stripe-checkout">
      <h2>Payment & delivery</h2>
      <p>
        Enter your delivery and payment details on Stripe. We deliver to England,
        Scotland, Wales and Northern Ireland.
      </p>
      {cancelled && attempt && (
        <p>
          Payment was cancelled. Resume this checkout or return to your bag.
        </p>
      )}
      {returned && (
        <p role="status">
          Checkout closed. You can review your bag and start again.
        </p>
      )}
      {!onlineCheckout && (
        <p role="status">Online payment is temporarily unavailable.</p>
      )}
      {message && (
        <p role="alert" className="commerce-alert">
          {message}
        </p>
      )}
      <button
        className="button dark"
        disabled={
          !onlineCheckout || !!busy || (!attempt && !quote.lines.length)
        }
        onClick={start}
      >
        {busy === "opening"
          ? "Opening Stripe…"
          : attempt
            ? "Resume Stripe checkout"
            : `Continue to Stripe · ${money(quote.total)}`}
      </button>
      {attempt && (
        <button
          className="text-link"
          disabled={!onlineCheckout || !!busy}
          onClick={cancel}
        >
          {busy === "closing"
            ? "Closing checkout…"
            : "Close checkout and edit bag"}
        </button>
      )}
    </section>
  );
}
