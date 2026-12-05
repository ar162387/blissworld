"use client";

/**
 * MarvDeluxe ad tracking helper.
 * Sends one shopping event to every pixel that is switched on (Meta, TikTok, Google).
 * Does nothing until the visitor has accepted marketing cookies.
 */

export type TrackItem = {
  id: string; // product slug or SKU
  name: string;
  price: number; // in pounds, e.g. 44.00
  quantity?: number;
  category?: string;
  variant?: string; // colour / size
};

export type TrackEvent =
  | "ViewContent"
  | "AddToCart"
  | "InitiateCheckout"
  | "Purchase";

type Payload = {
  items: TrackItem[];
  value?: number; // order total in pounds
  currency?: string; // defaults to GBP
  orderId?: string; // required for Purchase (stops double counting)
};

declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void;
    ttq?: { track: (...args: unknown[]) => void; page: () => void };
    gtag?: (...args: unknown[]) => void;
  }
}

export const CONSENT_KEY = "md-cookie-consent"; // "accepted" | "rejected"

export function hasMarketingConsent(): boolean {
  try {
    return localStorage.getItem(CONSENT_KEY) === "accepted";
  } catch {
    return false;
  }
}

const TIKTOK_NAMES: Record<TrackEvent, string> = {
  ViewContent: "ViewContent",
  AddToCart: "AddToCart",
  InitiateCheckout: "InitiateCheckout",
  Purchase: "CompletePayment",
};

const GOOGLE_NAMES: Record<TrackEvent, string> = {
  ViewContent: "view_item",
  AddToCart: "add_to_cart",
  InitiateCheckout: "begin_checkout",
  Purchase: "purchase",
};

export function track(event: TrackEvent, payload: Payload) {
  if (typeof window === "undefined" || !hasMarketingConsent()) return;

  const currency = payload.currency ?? "GBP";
  const value =
    payload.value ??
    payload.items.reduce((sum, i) => sum + i.price * (i.quantity ?? 1), 0);
  const ids = payload.items.map((i) => i.id);
  const eventId = payload.orderId ? `${event}-${payload.orderId}` : undefined;

  // Meta (Facebook / Instagram)
  window.fbq?.(
    "track",
    event,
    {
      content_ids: ids,
      content_type: "product",
      contents: payload.items.map((i) => ({
        id: i.id,
        quantity: i.quantity ?? 1,
        item_price: i.price,
      })),
      value,
      currency,
      num_items: payload.items.reduce((n, i) => n + (i.quantity ?? 1), 0),
    },
    eventId ? { eventID: eventId } : undefined,
  );

  // TikTok
  window.ttq?.track(
    TIKTOK_NAMES[event],
    {
      contents: payload.items.map((i) => ({
        content_id: i.id,
        content_name: i.name,
        content_type: "product",
        quantity: i.quantity ?? 1,
        price: i.price,
      })),
      value,
      currency,
    },
    eventId ? { event_id: eventId } : undefined,
  );

  // Google (Ads / Analytics)
  window.gtag?.("event", GOOGLE_NAMES[event], {
    currency,
    value,
    transaction_id: payload.orderId,
    items: payload.items.map((i) => ({
      item_id: i.id,
      item_name: i.name,
      item_category: i.category,
      item_variant: i.variant,
      price: i.price,
      quantity: i.quantity ?? 1,
    })),
  });

  // Google Ads purchase conversion (only if a conversion label is set)
  const adsLabel = process.env.NEXT_PUBLIC_GOOGLE_ADS_PURCHASE_LABEL;
  if (event === "Purchase" && adsLabel) {
    window.gtag?.("event", "conversion", {
      send_to: adsLabel, // e.g. "AW-123456789/AbCdEfGhIj"
      value,
      currency,
      transaction_id: payload.orderId,
    });
  }
}

/** Purchase should fire once per order, even if the confirmation page is refreshed. */
export function trackPurchaseOnce(payload: Payload & { orderId: string }) {
  try {
    const key = `md-tracked-${payload.orderId}`;
    if (localStorage.getItem(key)) return;
    track("Purchase", payload);
    if (hasMarketingConsent()) localStorage.setItem(key, "1");
  } catch {
    track("Purchase", payload);
  }
}
