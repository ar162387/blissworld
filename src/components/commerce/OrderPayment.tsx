"use client";

import { useEffect, useRef, useState } from "react";
import { money } from "@/data/pricing";
import { useCommerce } from "@/lib/demo-store";
import type { Order } from "@/lib/commerce";

const statusLabel = {
  pending: "Pending",
  requires_action: "Action required",
  succeeded: "Succeeded",
  failed: "Failed",
  canceled: "Cancelled",
};

export function amountRefunded(order: Order) {
  return (order.refunds ?? []).reduce(
    (total, refund) =>
      total + (refund.status === "succeeded" ? refund.amount : 0),
    0,
  );
}

export function paymentLabel(order: Order) {
  if (order.sample) return "Demo";
  if (order.paymentStatus === "pending") return "Awaiting payment";
  if (order.paymentStatus === "failed") return "Checkout closed";
  if (order.paymentStatus === "refunded") return "Refunded";
  if (order.paymentStatus === "paid")
    return amountRefunded(order) ? "Partially refunded" : "Paid";
  return "Unpaid";
}

export function OrderPayment({ order }: { order: Order }) {
  const refunds = order.refunds ?? [];
  const committed = refunds.reduce(
    (total, refund) =>
      total +
      (["pending", "requires_action", "succeeded"].includes(refund.status)
        ? refund.amount
        : 0),
    0,
  );
  const remaining = Math.max(0, order.total - committed);
  const onlineCheckout = useCommerce((state) => state.onlineCheckout);
  const [amount, setAmount] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [retry, setRetry] = useState<{ attempt: string; amount: number }>();
  const lock = useRef(false);
  const storageKey = `marvdeluxe.refund.${order.id}`;

  useEffect(() => {
    try {
      const stored = sessionStorage.getItem(storageKey);
      if (stored) {
        const previous = JSON.parse(stored);
        setRetry(previous);
        setAmount((previous.amount / 100).toFixed(2));
      }
    } catch {}
  }, [storageKey]);

  if (!order.paymentId) return null;
  const dashboard = `https://dashboard.stripe.com/${order.paymentLive ? "" : "test/"}payments/${encodeURIComponent(order.paymentId)}`;

  function saveRetry(next?: typeof retry) {
    setRetry(next);
    try {
      if (next) sessionStorage.setItem(storageKey, JSON.stringify(next));
      else sessionStorage.removeItem(storageKey);
    } catch {}
  }

  async function refund(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lock.current) return;
    const amountInPence = Math.round(Number(amount) * 100);
    if (
      !retry &&
      (!/^\d+(?:\.\d{1,2})?$/.test(amount) ||
        amountInPence < 1 ||
        amountInPence > remaining)
    ) {
      setError(`Enter a refund amount between £0.01 and ${money(remaining)}.`);
      return;
    }
    if (
      !retry &&
      !window.confirm(`Refund ${money(amountInPence)} for ${order.id}?`)
    )
      return;
    lock.current = true;
    setBusy(true);
    setMessage("");
    setError("");
    const operation = retry ?? {
      attempt: crypto.randomUUID(),
      amount: amountInPence,
    };
    saveRetry(operation);
    try {
      const response = await fetch("/api/admin/orders/refund", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: order.id, ...operation }),
      });
      const result = await response.json();
      if (!response.ok) {
        if (response.status === 400 || response.status === 409) saveRetry();
        throw new Error(result.error);
      }
      useCommerce.getState().applySnapshot(result.snapshot);
      setMessage(
        `Refund status ${statusLabel[result.refund.status as keyof typeof statusLabel]?.toLowerCase() ?? "unavailable"}.`,
      );
      saveRetry();
      setAmount("");
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : "Could not confirm the refund.",
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  return (
    <section className="order-payment">
      <h3>Stripe payment</h3>
      <p>
        <a
          className="text-link"
          href={dashboard}
          target="_blank"
          rel="noreferrer"
        >
          View transaction in Stripe
        </a>
      </p>
      {refunds.length > 0 && (
        <ul>
          {refunds.map((refund) => (
            <li key={refund.id}>
              {money(refund.amount)} · {statusLabel[refund.status]}
            </li>
          ))}
        </ul>
      )}
      {(remaining > 0 || retry) && onlineCheckout && (
        <form onSubmit={refund}>
          <label>
            Refund amount (£)
            <input
              inputMode="decimal"
              required
              value={amount}
              readOnly={!!retry}
              onChange={(event) => setAmount(event.target.value)}
            />
          </label>
          <small>
            {money(remaining)} available to refund. For an unshipped order,
            cancel it after a full refund to restore stock.
          </small>
          <button className="admin-button" type="submit" disabled={busy}>
            {busy
              ? "Checking refund…"
              : retry
                ? "Retry refund"
                : "Issue refund"}
          </button>
        </form>
      )}
      {message && <p role="status">{message}</p>}
      {error && (
        <p role="alert" className="commerce-alert">
          {error}
        </p>
      )}
    </section>
  );
}
