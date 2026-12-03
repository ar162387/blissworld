"use client";

import { useState } from "react";
import { api } from "@/lib/remote";
import type { CartLine } from "@/lib/commerce";

export function DeliveryRequest({
  cart,
  country = "GB",
}: {
  cart: CartLine[];
  country?: string;
}) {
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  return (
    <form
      className="checkout-form"
      onSubmit={async (event) => {
        event.preventDefault();
        if (busy || sent) return;
        const fields = new FormData(event.currentTarget);
        setBusy(true);
        setError("");
        try {
          await api("/api/delivery-requests", {
            method: "POST",
            body: JSON.stringify({
              email: fields.get("email"),
              postcode: fields.get("postcode"),
              cart,
              country,
            }),
          });
          setSent(true);
        } catch (error) {
          setError(
            error instanceof Error
              ? error.message
              : "Could not send the delivery request.",
          );
        } finally {
          setBusy(false);
        }
      }}
    >
      <h2>Request a delivery quote</h2>
      {sent ? (
        <p role="status">
          Request received. MarvDeluxe will email you with your delivery
          options. No payment was taken.
        </p>
      ) : (
        <>
          <p>
            We’ll confirm which services are available for this basket and
            destination before you pay.
          </p>
          <label>
            Email address
            <input
              name="email"
              type="email"
              autoComplete="email"
              maxLength={200}
              required
            />
          </label>
          <label>
            {country === "GB"
              ? "UK postcode"
              : "Postcode or ZIP code (if applicable)"}
            <input
              name="postcode"
              autoComplete="postal-code"
              maxLength={30}
              required={country === "GB"}
            />
          </label>
          {error && <p role="alert">{error}</p>}
          <button className="button dark" disabled={busy}>
            {busy ? "Sending…" : "Request delivery quote"}
          </button>
        </>
      )}
    </form>
  );
}
