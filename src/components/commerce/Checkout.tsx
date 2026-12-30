"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useCommerce } from "@/lib/demo-store";
import { isDeliveryPhone, totals, type Address } from "@/lib/commerce";
import { storefrontMotto } from "@/lib/brand";
import { checkoutAttempt, type CheckoutAttempt } from "@/lib/checkout-attempt";
import { money } from "@/data/pricing";
import { MediaImage } from "./Shared";
import { StripeCheckout } from "./StripeCheckout";
import { DeliveryRequest } from "./DeliveryRequest";
import { countryName, isAvailableDestination, shippingCountry } from "@/lib/international-shipping";
export function Checkout() {
  const data = useCommerce((s) => s.data),
    connected = useCommerce((s) => s.connected),
    orderRequests = useCommerce((s) => s.orderRequests),
    saving = useCommerce((s) => s.saving),
    ready = useCommerce((s) => s.ready),
    placeOrder = useCommerce((s) => s.placeOrder),
    error = useCommerce((s) => s.error);
  const [confirmation, setConfirmation] = useState("");
  const [savedAttempt, setAttempt] = useState<CheckoutAttempt | null>(
    checkoutAttempt,
  );
  const attempt = connected && !orderRequests ? savedAttempt : null;
  const selectedCountry = useCommerce((state) => state.deliveryCountry);
  const setDeliveryCountry = useCommerce((state) => state.setDeliveryCountry);
  const international = data.settings.internationalShipping;
  const country =
    connected && !orderRequests && international
      ? attempt
        ? (attempt.country ?? "GB")
        : (shippingCountry(selectedCountry, international) ?? "GB")
      : "GB";
  const locked = useRef(false);
  useEffect(() => {
    // The catalogue can be a minute old, so load current stock before payment.
    const store = useCommerce.getState();
    void store
      .hydrate()
      .then(() => store.refresh())
      .catch(() => {});
  }, []);
  const quote = totals(data, country);
  const summary = attempt?.summary ?? quote;
  const manualDelivery = summary.deliveryQuote?.kind === "manual";
  if (!ready) return <div className="empty-state">Opening checkout…</div>;
  if (confirmation)
    return (
      <section className="checkout-confirmation">
        <p className="eyebrow">{storefrontMotto}</p>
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
          <p
            role="status"
            style={{
              padding: "12px",
              background: "#fff0c2",
              color: "#542e00",
              fontWeight: 700,
            }}
          >
            Test checkout only. No real payments are accepted and orders will
            not be fulfilled.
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
        <div>
          {connected && !orderRequests && international && (
            <div className="checkout-form checkout-destination">
              <label>
                Delivery country
                <select
                  value={country}
                  disabled={!!attempt}
                  onChange={(event) => setDeliveryCountry(event.target.value)}
                >
                  <option value="GB">United Kingdom</option>
                  {Object.keys(international.countries)
                    .filter((code) => isAvailableDestination(international, code))
                    .map((code) => ({ code, name: countryName(code) }))
                    .sort((a, b) => a.name.localeCompare(b.name))
                    .map(({ code, name }) => (
                      <option key={code} value={code}>
                        {name}
                      </option>
                    ))}
                </select>
              </label>
              {attempt && (
                <p>
                  To change the delivery country, go back to your bag first.
                </p>
              )}
              {country !== "GB" && (
                <p>
                  International postage is charged on all orders. Local import
                  taxes, duties or handling fees may be due before delivery.
                </p>
              )}
            </div>
          )}
          {connected && manualDelivery && !attempt ? (
            <DeliveryRequest
              key={`${country}:${JSON.stringify(data.cart)}`}
              cart={data.cart}
              country={country}
            />
          ) : connected && !orderRequests ? (
            <StripeCheckout
              cart={data.cart}
              quote={quote}
              country={country}
              attempt={attempt}
              setAttempt={setAttempt}
            />
          ) : (
            <form
              className="checkout-form"
              onSubmit={async (e) => {
                e.preventDefault();
                if (locked.current) return;
                locked.current = true;
                const f = new FormData(e.currentTarget);
                const address = Object.fromEntries(
                  [
                    "name",
                    "email",
                    "phone",
                    "address",
                    "city",
                    "postcode",
                    "country",
                  ].map((k) => [k, String(f.get(k) ?? "").trim()]),
                ) as Address;
                const id = await placeOrder(address);
                if (id) setConfirmation(id);
                else locked.current = false;
              }}
            >
              <h2>Contact & delivery</h2>
              <label>
                Full name
                <input
                  name="name"
                  autoComplete="name"
                  required
                  maxLength={120}
                />
              </label>
              <label>
                Email address
                <input
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  maxLength={200}
                  aria-describedby="tracking-email-help"
                />
              </label>
              <small id="tracking-email-help">
                Use an email address you can access so we can send your parcel
                tracking link when your order is dispatched.
              </small>
              <label>
                Phone number for delivery
                <input
                  name="phone"
                  type="tel"
                  autoComplete="tel"
                  required
                  maxLength={32}
                  aria-describedby="delivery-phone-help"
                  onChange={({ currentTarget }) =>
                    currentTarget.setCustomValidity(
                      !currentTarget.value || isDeliveryPhone(currentTarget.value)
                        ? ""
                        : "Enter a valid phone number for delivery.",
                    )
                  }
                />
              </label>
              <small id="delivery-phone-help">
                We or the courier may call if there’s a problem with delivery.
              </small>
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
        </div>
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
              <span>
                {summary.deliveryQuote?.kind === "parcel"
                  ? `${country === "GB" ? "Tracked 48" : "International delivery"} · ${summary.deliveryQuote.name}`
                  : "Delivery"}
              </span>
              <strong>
                {manualDelivery
                  ? "Quote required"
                  : summary.delivery
                    ? money(summary.delivery)
                    : "Free"}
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
          {!attempt && (!connected || orderRequests || manualDelivery) && (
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
