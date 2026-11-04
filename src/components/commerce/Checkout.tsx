"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import { useCommerce } from "@/lib/demo-store";
import { totals, type Address } from "@/lib/commerce";
import { money } from "@/data/pricing";
import { MediaImage } from "./Shared";
export function Checkout() {
  const data = useCommerce((s) => s.data),
    ready = useCommerce((s) => s.ready),
    placeOrder = useCommerce((s) => s.placeOrder),
    error = useCommerce((s) => s.error);
  const [confirmation, setConfirmation] = useState("");
  const locked = useRef(false);
  const summary = totals(data);
  if (!ready) return <div className="empty-state">Opening checkout…</div>;
  if (confirmation)
    return (
      <section className="checkout-confirmation">
        <p className="eyebrow">A LITTLE MORE BLISS</p>
        <span className="confirmation-mark">✓</span>
        <h1>Your demo order is in.</h1>
        <p>
          Order <strong>{confirmation}</strong>
        </p>
        <p>
          This is a browser-local demonstration. No payment was collected and no
          order was sent.
        </p>
        <Link href="/catalogue" className="button dark">
          Continue shopping
        </Link>
        <Link href="/studio" className="text-link">
          View it in the owner workspace ↗
        </Link>
      </section>
    );
  if (!summary.lines.length)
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
        <p className="eyebrow">BLISSWORLD / DEMO CHECKOUT</p>
        <h1>
          A little closer to <em>yours.</em>
        </h1>
        <p>
          No payment collected. Delivery details and this demo order stay in
          this browser.
        </p>
      </header>
      <div className="checkout-grid">
        <form
          className="checkout-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (locked.current) return;
            locked.current = true;
            const f = new FormData(e.currentTarget);
            const address = Object.fromEntries(
              ["name", "email", "address", "city", "postcode", "country"].map(
                (k) => [k, String(f.get(k) ?? "").trim()],
              ),
            ) as Address;
            const id = placeOrder(address);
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
          <div className="demo-payment">
            <strong>Demo checkout</strong>
            <p>
              No card details needed. This creates a local demo order and
              updates demo inventory.
            </p>
          </div>
          {error && (
            <p role="alert" className="commerce-alert">
              {error}
            </p>
          )}
          <button className="button dark" type="submit">
            Place demo order · {money(summary.total)}
          </button>
        </form>
        <aside className="checkout-review">
          <h2>Your order</h2>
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
              <span>Delivery</span>
              <strong>
                {summary.delivery ? money(summary.delivery) : "Free"}
              </strong>
            </p>
            {summary.savings > 0 && (
              <p className="cart-savings">You save {money(summary.savings)}</p>
            )}
            <p className="cart-total">
              <span>Total</span>
              <strong>{money(summary.total)}</strong>
            </p>
          </div>
          <button
            className="text-link"
            onClick={() => useCommerce.getState().setCartOpen(true)}
          >
            Edit your bag ↗
          </button>
        </aside>
      </div>
    </section>
  );
}
