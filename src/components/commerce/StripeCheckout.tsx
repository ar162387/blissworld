"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { StoreLink as Link } from "@/components/StoreLink";
import { Arrow } from "@/components/Icons";
import { api } from "@/lib/remote";
import { useCommerce } from "@/lib/demo-store";
import {
  checkoutAttempt,
  saveCheckoutAttempt,
  type CheckoutAttempt,
} from "@/lib/checkout-attempt";
import type { CartLine, totals } from "@/lib/commerce";
import { money } from "@/data/pricing";
import { track } from "@/lib/track";

export function StripeCheckout({
  cart,
  quote,
  country,
  attempt,
  setAttempt,
}: {
  cart: CartLine[];
  quote: ReturnType<typeof totals>;
  country: string;
  attempt: CheckoutAttempt | null;
  setAttempt: (attempt: CheckoutAttempt | null) => void;
}) {
  const [busy, setBusy] = useState<"opening" | "closing" | null>(null);
  const [message, setMessage] = useState("");
  const lock = useRef(false);
  const router = useRouter();
  const onlineCheckout = useCommerce((state) => state.onlineCheckout);

  useEffect(() => {
    const restore = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      setAttempt(checkoutAttempt());
      setBusy(null);
      lock.current = false;
    };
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
      country,
      summary: quote,
    };
    saveCheckoutAttempt(next);
    setAttempt(next);
    if (!attempt)
      track("InitiateCheckout", {
        items: quote.lines.map((l) => ({
          id: l.productId,
          name: l.name,
          price: l.price / 100,
          quantity: l.quantity,
          category: l.categoryId,
          variant: l.sku,
        })),
        value: quote.total / 100,
      });
    try {
      const result = await api("/api/orders", {
        method: "POST",
        body: JSON.stringify({
          requestId: next.requestId,
          created: next.created,
          cart: next.cart,
          total: next.total,
          country: next.country,
          deliveryBand:
            next.summary?.deliveryQuote?.kind === "parcel"
              ? next.summary.deliveryQuote.band
              : undefined,
          parcelCount:
            next.summary?.deliveryQuote?.kind === "parcel"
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

  async function backToBag() {
    if (lock.current) return;
    if (!attempt) {
      useCommerce.getState().setCartOpen(true);
      return;
    }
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
      const checkoutUrl = new URL(window.location.href);
      if (checkoutUrl.searchParams.has("cancelled")) {
        checkoutUrl.searchParams.delete("cancelled");
        window.history.replaceState(null, "", checkoutUrl);
      }
      await useCommerce
        .getState()
        .refresh()
        .catch(() => {});
      setAttempt(null);
      useCommerce.getState().setCartOpen(true);
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Could not cancel checkout.",
      );
    }
    lock.current = false;
    setBusy(null);
  }

  return (
    <section className="checkout-form stripe-checkout">
      <h2>Payment & delivery</h2>
      <p>
        Enter your email address, delivery address, phone number and payment
        details securely on Stripe.
      </p>
      <p>
        Use an email address you can access so we can send your parcel tracking
        link when your order is dispatched. We or the courier may call if
        there’s a problem with delivery.
      </p>
      {!onlineCheckout && (
        <p role="status">Online payment is temporarily unavailable.</p>
      )}
      {message && (
        <p role="alert" className="commerce-alert">
          {message}
        </p>
      )}
      <button
        type="button"
        className="button dark stripe-checkout-primary"
        disabled={
          !onlineCheckout || !!busy || (!attempt && !quote.lines.length)
        }
        data-opening={busy === "opening"}
        onClick={start}
      >
        {busy === "opening"
          ? "Opening Stripe…"
          : attempt
            ? "Resume payment"
            : `Continue to Stripe · ${money(quote.total)}`}
        <span className="stripe-checkout-icon" aria-hidden="true">
          {busy === "opening" ? (
            <span className="stripe-checkout-spinner" />
          ) : (
            <Arrow />
          )}
        </span>
      </button>
      <button
        type="button"
        className="stripe-checkout-back"
        disabled={!!busy || (!!attempt && !onlineCheckout)}
        onClick={backToBag}
      >
        <Arrow />
        {busy === "closing" ? "Opening your bag…" : "Back to bag"}
      </button>
      <p>For change-of-mind returns, you cover direct return postage.</p>
      <p className="checkout-care-links">
        <Link href="/delivery">Delivery information</Link>
        <Link href="/returns">Returns &amp; refunds</Link>
        <Link href="/terms">Terms &amp; conditions</Link>
        <Link href="/privacy">Privacy information</Link>
        <Link href="/contact">Seller contact details</Link>
      </p>
      <span className="sr-only" role="status">
        {busy === "opening"
          ? "Opening Stripe checkout."
          : busy === "closing"
            ? "Opening your shopping bag."
            : ""}
      </span>
    </section>
  );
}
