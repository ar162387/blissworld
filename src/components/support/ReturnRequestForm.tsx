"use client";

import { useRef, useState, type FormEvent } from "react";
import { StoreLink as Link } from "@/components/StoreLink";
import { api } from "@/lib/remote";
import { returnReasons, storeSupport } from "@/lib/support";

export function ReturnRequestForm() {
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState("");
  const submitting = useRef(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    const data = new FormData(event.currentTarget);
    submitting.current = true;
    setError("");
    setState("sending");
    try {
      await api("/api/support-requests", {
        method: "POST",
        body: JSON.stringify(Object.fromEntries(data)),
      });
      setState("sent");
    } catch (error) {
      setError(error instanceof Error ? error.message : "Please try again.");
      setState("idle");
    } finally {
      submitting.current = false;
    }
  }

  return (
    <>
      <p className="support-form-status" role="status">
        {state === "sent" &&
          "Request received. We’ll reply to the email address you entered."}
      </p>
      {state !== "sent" && (
        <form className="support-form" onSubmit={submit}>
          <div className="support-form-row">
            <label>
              Order reference
              <input
                name="reference"
                placeholder="MD-…"
                required
                maxLength={15}
                pattern="[Mm][Dd]-[A-Fa-f0-9]{12}"
                aria-describedby="return-reference-help"
              />
              <small id="return-reference-help">
                You’ll find this on your order confirmation page.
              </small>
            </label>
            <label>
              Order email address
              <input
                name="email"
                type="email"
                autoComplete="email"
                required
                maxLength={200}
              />
            </label>
          </div>
          <label>
            How can we help?
            <select name="reason" required>
              <option value="">Select an option</option>
              {Object.entries(returnReasons).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Item and details
            <textarea
              name="message"
              rows={4}
              maxLength={2000}
              required
              aria-describedby="return-privacy"
            />
          </label>
          <div hidden>
            <label>
              Website
              <input name="website" autoComplete="off" tabIndex={-1} />
            </label>
          </div>
          <p id="return-privacy">
            Leave payment details out of your message. See our{" "}
            <Link href="/privacy">privacy information</Link> for how we use your
            request.
          </p>
          {error && (
            <p role="alert">
              {error} You can also{" "}
              <a href={`mailto:${storeSupport.email}`}>email us</a>.
            </p>
          )}
          <button
            className="button dark"
            type="submit"
            disabled={state === "sending"}
          >
            {state === "sending" ? "Sending…" : "Send return request"}
          </button>
        </form>
      )}
    </>
  );
}
