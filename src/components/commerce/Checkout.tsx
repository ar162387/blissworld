"use client";
import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useCommerce } from "@/lib/demo-store";
import { totals, type Address } from "@/lib/commerce";
import { checkoutAttempt, type CheckoutAttempt } from "@/lib/checkout-attempt";
import { money } from "@/data/pricing";
import { MediaImage } from "./Shared";
import { StripeCheckout } from "./StripeCheckout";
import { DeliveryRequest } from "./DeliveryRequest";
export function Checkout() {
  const data = useCommerce((s) => s.data),
    connected = useCommerce((s) => s.connected),
    orderRequests = useCommerce((s) => s.orderRequests),
    saving = useCommerce((s) => s.saving),
    ready = useCommerce((s) => s.ready),
    placeOrder = useCommerce((s) => s.placeOrder),
    error = useCommerce((s) => s.error);
  const [confirmation, setConfirmation] = useState("");
  const [attempt, setAttempt] = useState<CheckoutAttempt | null>(null);
  const locked = useRef(false);
  const quote = totals(data);
  const summary = attempt?.summary ?? quote;
  const manualDelivery = summary.deliveryQuote?.kind === "manual";
  useEffect(() => {
    if (connected) setAttempt(checkoutAttempt());
  }, [connected]);
  if (!ready) return <div className="empty-state">Opening checkout…</div>;
  if (confirmation)
    return (
      <section className="checkout-confirmation">
        <p className="eyebrow">A LITTLE MORE BLISS</p>
        <span className="confirmation-mark">✓</span>
        <h1>
          {orderRequests ? "Order request received." : "Your demo order is in."}
        </h1>
        <p>
          Order <strong>{confirmation}</strong>
        </p>
        <p>
          {orderRequests
            ? "The store will contact you about your order. No payment was collected."
            : "This is a local demonstration. No payment was collected."}
        </p>
        <Link href="/catalogue" className="button dark">
          Continue shopping
        </Link>
        {!connected && (
          <Link href="/studio" className="text-link">
            View it in the owner workspace
          </Link>
        )}
      </section>
    );
  if ((!connected || orderRequests) && !summary.lines.length)
    return (
      <section className="empty-state">
        <h1>Your bag is empty.</h1>
        <Link href="/catalogue" className="button dark">
          Explore the collection
        </Link>
      </section>
    );
  return (
    <section className="checkout-page">
      <header>
        {process.env.NEXT_PUBLIC_STRIPE_TEST_MODE === "true" && (
          <p role="status" style={{padding: "12px", background: "#fff0c2", color: "#542e00", fontWeight: 700}}>
            Test checkout only. No real payments are accepted and orders will not be fulfilled.
          </p>
        )}
        <h1>Checkout</h1>
        <p>
          {orderRequests
            ? "Send your order request to MarvDeluxe. No payment is collected at checkout."
            : connected
              ? "Review your bag before paying."
              : "Frontend demonstration. No payment is collected."}
        </p>
      </header>
      <div className="checkout-grid">
        {connected && manualDelivery && !attempt ? (
          <DeliveryRequest key={JSON.stringify(data.cart)} cart={data.cart} />
        ) : connected && !orderRequests ? (
          <Suspense fallback={<p role="status">Opening checkout…</p>}>
            <StripeCheckout
              cart={data.cart}
              quote={quote}
              attempt={attempt}
              setAttempt={setAttempt}
            />
          </Suspense>
        ) : (
          <form
            className="checkout-form"
            onSubmit={async (e) => {
              e.preventDefault();
              if (locked.current) return;
              locked.current = true;
              const f = new FormData(e.currentTarget);
              const address = Object.fromEntries(
                ["name", "email", "address", "city", "postcode", "country"].map(
                  (k) => [k, String(f.get(k) ?? "").trim()],
                ),
              ) as Address;
              const id = await placeOrder(address);
              if (id) setConfirmation(id);
              else locked.current = false;
            }}
          >
            <h2>Contact & delivery</h2>
            <label>
              Full name
              <input name="name" autoComplete="name" required maxLength={120} />
            </label>
            <label>
              Email address
              <input
                name="email"
                type="email"
                autoComplete="email"
                required
                maxLength={200}
              />
            </label>
            <label>
              Street address
              <input
                name="address"
                autoComplete="street-address"
                required
                maxLength={240}
              />
            </label>
            <div className="field-grid">
              <label>
                City
                <input
                  name="city"
                  autoComplete="address-level2"
                  required
                  maxLength={100}
                />
              </label>
              <label>
                Postcode
                <input
                  name="postcode"
                  autoComplete="postal-code"
                  required
                  maxLength={30}
                />
              </label>
            </div>
            <label>
              Country
              <input
                name="country"
                autoComplete="country-name"
                defaultValue="United Kingdom"
                required
                maxLength={100}
              />
            </label>
            {!connected && (
              <div className="demo-payment">
                <strong>Demo checkout</strong>
                <p>No card details needed for this local demonstration.</p>
              </div>
            )}
            {error && (
              <p role="alert" className="commerce-alert">
                {error}
              </p>
            )}
            <button className="button dark" type="submit" disabled={saving}>
              {saving
                ? "Placing order…"
                : orderRequests
                  ? "Place order request"
                  : "Place demo order"}{" "}
              · {money(summary.total)}
            </button>
          </form>
        )}
        <aside className="checkout-review">
          <h2>Your order</h2>
          {!summary.lines.length && (
            <p>
              Your bag has no available items.{" "}
              <Link className="text-link" href="/catalogue">
                Continue shopping
              </Link>
            </p>
          )}
          {summary.lines.map((l) => (
            <article
              className="checkout-line"
              key={`${l.productId}:${l.variantId}`}
            >
              <MediaImage src={l.image} alt={l.name} />
              <div>
                <h3>{l.name}</h3>
                <p>{l.attributes}</p>
                <p>Quantity {l.quantity}</p>
              </div>
              <strong>{money(l.price * l.quantity)}</strong>
            </article>
          ))}
          <div className="cart-summary">
            <p>
              <span>Subtotal</span>
              <strong>{money(summary.subtotal)}</strong>
            </p>
            <p>
              <span>{summary.deliveryQuote?.kind === "parcel" ? `Tracked 48 · ${summary.deliveryQuote.name}` : "Delivery"}</span>
              <strong>
                {manualDelivery ? "Quote required" : summary.delivery ? money(summary.delivery) : "Free"}
              </strong>
            </p>
            {summary.savings > 0 && (
              <p className="cart-savings">You save {money(summary.savings)}</p>
            )}
            <p className="cart-total">
              <span>{manualDelivery ? "Total before delivery" : "Total"}</span>
              <strong>{money(summary.total)}</strong>
            </p>
          </div>
          {!attempt && (
            <button
              className="text-link"
              onClick={() => useCommerce.getState().setCartOpen(true)}
            >
              Edit your bag
            </button>
          )}
        </aside>
      </div>
    </section>
  );
}
