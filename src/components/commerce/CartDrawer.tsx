"use client";
import { useEffect, useRef } from "react";
import { StoreLink as Link } from "@/components/StoreLink";
import { useCommerce } from "@/lib/demo-store";
import { checkoutAttempt } from "@/lib/checkout-attempt";
import { totals } from "@/lib/commerce";
import { money } from "@/data/pricing";
import { MediaImage, Quantity } from "./Shared";
export function CartDrawer() {
  const data = useCommerce((s) => s.data),
    open = useCommerce((s) => s.cartOpen),
    setOpen = useCommerce((s) => s.setCartOpen),
    setQuantity = useCommerce((s) => s.setQuantity),
    country = useCommerce((s) => s.deliveryCountry),
    error = useCommerce((s) => s.error),
    notice = useCommerce((s) => s.notice);
  const dialog = useRef<HTMLDialogElement>(null);
  const summary = totals(data, country);
  const attempt = open ? checkoutAttempt() : null;
  const count = summary.lines.reduce((sum, item) => sum + item.quantity, 0);
  const manualDelivery = summary.deliveryQuote?.kind === "manual";
  const freeDelivery = country === "GB" ? data.settings.freeDelivery : null;
  const remaining = Math.max(0, (freeDelivery ?? 0) - summary.subtotal);
  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    if (open) {
      const active = document.activeElement as HTMLElement;
      const focus =
        active && active !== document.body
          ? active
          : document.querySelector<HTMLElement>("[data-cart-trigger]");
      el.showModal();
      const previous = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      return () => {
        el.close();
        document.body.style.overflow = previous;
        if (focus?.isConnected) focus.focus();
      };
    }
  }, [open]);
  return (
    <dialog
      ref={dialog}
      className="cart-dialog"
      aria-label="Shopping bag"
      aria-labelledby="bag-title"
      onCancel={() => setOpen(false)}
      onKeyDown={(event) => {
        if (event.key !== "Tab") return;
        const elements = [
          ...event.currentTarget.querySelectorAll<HTMLElement>(
            'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex="0"]',
          ),
        ].filter((el) => el.getClientRects().length > 0);
        const first = elements[0],
          last = elements.at(-1);
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first?.focus();
        }
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) setOpen(false);
      }}
    >
      <div className="cart-panel">
        <div className="cart-heading">
          <div>
            <p className="eyebrow">YOUR EVERYDAY FAVOURITES</p>
            <h2 id="bag-title">
              Shopping bag{" "}
              <span>({count})</span>
            </h2>
          </div>
          <button
            type="button"
            className="icon-button"
            aria-label="Close shopping bag"
            onClick={() => setOpen(false)}
            autoFocus
          >
            ×
          </button>
        </div>
        {error && (
          <p role="alert" className="commerce-alert">
            {error}
          </p>
        )}
        {notice && (
          <p role="status" className="commerce-notice">
            {notice}
          </p>
        )}
        <div className="cart-items">
          {attempt && (
            <div className="cart-empty">
              <h3>Your checkout is open</h3>
              <p>Return to checkout to resume payment or release the stock held for this order.</p>
              <Link href="/checkout" className="button dark" onClick={() => setOpen(false)}>Return to checkout</Link>
            </div>
          )}
          {!attempt && summary.lines.length > 0 && freeDelivery !== null && (
            <section className="cart-delivery-progress" aria-label="Free delivery">
              <p role="status">
                {remaining ? (
                  <>Add <strong>{money(remaining)}</strong> more for free UK delivery.</>
                ) : manualDelivery ? (
                  <>Your bag qualifies for free UK delivery. Request a quote to confirm packing.</>
                ) : (
                  <strong>You’ve unlocked free UK delivery.</strong>
                )}
              </p>
              {freeDelivery > 0 && (
                <progress
                  aria-hidden="true"
                  max={freeDelivery}
                  value={Math.min(summary.subtotal, freeDelivery)}
                />
              )}
            </section>
          )}
          {attempt ? null : summary.lines.length ? (
            summary.lines.map((line) => {
              const v = data.catalogue.products
                .find((p) => p.slug === line.productId)!
                .combinations!.find((v) => v.id === line.variantId)!;
              return (
                <article
                  className="cart-line"
                  key={`${line.productId}:${line.variantId}`}
                >
                  <Link
                    href={`/products/${line.productId}`}
                    onClick={() => setOpen(false)}
                  >
                    <MediaImage src={line.image} alt={line.name} />
                  </Link>
                  <div>
                    <Link
                      href={`/products/${line.productId}`}
                      onClick={() => setOpen(false)}
                    >
                      <h3>{line.name}</h3>
                    </Link>
                    <p>{line.attributes}</p>
                    <strong>{money(line.price)}</strong>
                    {line.price < line.original && (
                      <del>{money(line.original)}</del>
                    )}
                    <div className="cart-line-actions">
                      <Quantity
                        label={`${line.name} quantity`}
                        value={line.quantity}
                        max={v.stock}
                        onChange={(n) =>
                          setQuantity(line.productId, line.variantId, n)
                        }
                      />
                      <button
                        className="text-link"
                        onClick={() =>
                          setQuantity(line.productId, line.variantId, 0)
                        }
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                </article>
              );
            })
          ) : (
            <div className="cart-empty">
              <span>♡</span>
              <h3>A little room for bliss.</h3>
              <p>Your bag is waiting for something lovely.</p>
              <Link
                href="/catalogue"
                className="button dark"
                onClick={() => setOpen(false)}
              >
                Explore the collection
              </Link>
            </div>
          )}
        </div>
        {!attempt && summary.lines.length > 0 && (
          <div className="cart-summary">
            {summary.savings > 0 && (
              <p className="cart-savings">
                You’re saving {money(summary.savings)}
              </p>
            )}
            <p>
              <span>Subtotal</span>
              <strong>{money(summary.subtotal)}</strong>
            </p>
            <p>
              <span>Delivery estimate</span>
              <strong>
                {manualDelivery ? "Quote required" : summary.delivery ? money(summary.delivery) : "Free"}
              </strong>
            </p>
            <p className="cart-total">
              <span>{manualDelivery ? "Total before delivery" : "Estimated total"}</span>
              <strong>{money(summary.total)}</strong>
            </p>
            <Link
              href="/checkout"
              className="button dark"
              onClick={() => setOpen(false)}
            >
              Continue to checkout
            </Link>
          </div>
        )}
      </div>
    </dialog>
  );
}
