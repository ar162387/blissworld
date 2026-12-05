"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CONSENT_KEY } from "@/lib/track";

/**
 * UK-compliant cookie banner: ad pixels stay off until "Accept" is clicked.
 * "Reject" is as easy as "Accept". Visitors can reopen it from the footer
 * with a link/button that calls window.dispatchEvent(new Event("md-open-cookies")).
 */
export function CookieBanner() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    try {
      if (!localStorage.getItem(CONSENT_KEY)) setOpen(true);
    } catch {
      setOpen(true);
    }
    const reopen = () => setOpen(true);
    window.addEventListener("md-open-cookies", reopen);
    return () => window.removeEventListener("md-open-cookies", reopen);
  }, []);

  const choose = (choice: "accepted" | "rejected") => {
    try {
      localStorage.setItem(CONSENT_KEY, choice);
    } catch {}
    window.dispatchEvent(new Event("md-consent-change"));
    setOpen(false);
    // If someone withdraws consent after pixels loaded, reload so they stop.
    if (choice === "rejected" && (window.fbq || window.ttq || window.gtag)) {
      window.location.reload();
    }
  };

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-live="polite"
      aria-label="Cookie preferences"
      style={{
        position: "fixed",
        left: 16,
        right: 16,
        bottom: 16,
        zIndex: 1000,
        maxWidth: 560,
        margin: "0 auto",
        background: "#fbf8f3",
        color: "#2b211c",
        border: "1px solid #e4dccf",
        borderRadius: 14,
        boxShadow: "0 12px 40px rgba(43,33,28,.18)",
        padding: "18px 20px",
        fontSize: 14,
        lineHeight: 1.5,
      }}
    >
      <p style={{ margin: "0 0 12px" }}>
        We use essential cookies to run our shop. With your permission we also
        use marketing cookies (Meta, TikTok and Google) to measure our adverts
        and show you relevant offers. See our{" "}
        <Link href="/privacy#cookies" style={{ textDecoration: "underline" }}>
          cookie information
        </Link>
        .
      </p>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        <button
          type="button"
          onClick={() => choose("rejected")}
          style={{
            flex: 1,
            minWidth: 140,
            padding: "10px 14px",
            borderRadius: 999,
            border: "1px solid #5b2333",
            background: "transparent",
            color: "#5b2333",
            cursor: "pointer",
            fontWeight: 600,
          }}
        >
          Reject marketing
        </button>
        <button
          type="button"
          onClick={() => choose("accepted")}
          style={{
            flex: 1,
            minWidth: 140,
            padding: "10px 14px",
            borderRadius: 999,
            border: "1px solid #5b2333",
            background: "#5b2333",
            color: "#fff",
            cursor: "pointer",
            fontWeight: 600,
          }}
        >
          Accept all
        </button>
      </div>
    </div>
  );
}
