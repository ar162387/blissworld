import "server-only";
import Stripe from "stripe";
import { connected, rpc, supabase } from "./supabase";
import type { Address, CartLine } from "@/lib/commerce";

export const stripeSource = "marvdeluxe_store";
export const uuid =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export const sessionId = /^cs_(?:test|live)_[a-zA-Z0-9]{16,160}$/;
export const stripeLive = () =>
  /^(?:sk|rk)_live_/.test(process.env.STRIPE_SECRET_KEY ?? "");
export const acceptsOrderRequests = () =>
  connected() &&
  !process.env.STRIPE_SECRET_KEY &&
  !process.env.STRIPE_WEBHOOK_SECRET;
export const stripeReady = () =>
  connected() &&
  /^(?:sk|rk)_(?:test|live)_/.test(process.env.STRIPE_SECRET_KEY ?? "") &&
  !!process.env.STRIPE_WEBHOOK_SECRET &&
  (process.env.VERCEL_ENV !== "production" || stripeLive() || process.env.NEXT_PUBLIC_STRIPE_TEST_MODE === "true") &&
  (!stripeLive() || process.env.SITE_ORIGIN?.startsWith("https://") === true);

let client: Stripe | undefined;
export function stripe() {
  if (!process.env.STRIPE_SECRET_KEY) throw new Error("Stripe is unavailable.");
  return (client ??= new Stripe(process.env.STRIPE_SECRET_KEY, {
    maxNetworkRetries: 1,
    timeout: 10000,
  }));
}

export function stripeOrder(
  column: "id" | "request_id" | "stripe_session_id",
  value: string,
) {
  return supabase(
    `/rest/v1/md_orders?${column}=eq.${encodeURIComponent(value)}&stripe_livemode=eq.${stripeLive()}&select=id,request_id,total,payment_status,stripe_session_id,stripe_payment_intent_id&limit=1`,
  ).then(
    (rows) =>
      rows[0] as
        | {
            id: string;
            request_id: string;
            total: number;
            payment_status: "pending" | "failed" | "paid" | "refunded";
            stripe_session_id: string;
            stripe_payment_intent_id: string | null;
          }
        | undefined,
  );
}

export function validBag(cart: unknown): cart is CartLine[] {
  return (
    Array.isArray(cart) &&
    cart.length > 0 &&
    cart.length <= 50 &&
    new Set(
      cart.map((line) => JSON.stringify([line?.productId, line?.variantId])),
    ).size === cart.length &&
    cart.every(
      (line) =>
        line &&
        typeof line.productId === "string" &&
        line.productId.length <= 150 &&
        typeof line.variantId === "string" &&
        line.variantId.length <= 150 &&
        Number.isInteger(line.quantity) &&
        line.quantity >= 1 &&
        line.quantity <= 99,
    )
  );
}

function deliveryDetails(session: Stripe.Checkout.Session): Address {
  const shipping = session.collected_information?.shipping_details;
  const email = session.customer_details?.email;
  const phone = session.customer_details?.phone?.trim();
  if (!shipping?.address || !email)
    throw new Error("Stripe delivery details are unavailable.");
  return {
    name: shipping.name,
    email,
    ...(phone ? { phone } : {}),
    address: [shipping.address.line1, shipping.address.line2]
      .filter(Boolean)
      .join(", "),
    city: shipping.address.city ?? "",
    region: shipping.address.state ?? "",
    postcode: shipping.address.postal_code ?? "",
    country: shipping.address.country ?? "",
  };
}

export async function settleCheckout(
  session: Stripe.Checkout.Session,
  paymentFailed = false,
) {
  if (
    session.metadata?.source !== stripeSource ||
    session.livemode !== stripeLive()
  )
    return;
  if (session.mode !== "payment" || session.currency !== "gbp")
    throw new Error("Unexpected checkout currency or mode.");
  const paid =
    session.status === "complete" && session.payment_status === "paid";
  if (!paid && session.status !== "expired" && !paymentFailed) return;
  await rpc("md_settle_checkout", {
    session_id: session.id,
    live: session.livemode,
    amount: session.amount_total,
    outcome: paid ? "paid" : "failed",
    intent_id:
      typeof session.payment_intent === "string"
        ? session.payment_intent
        : (session.payment_intent?.id ?? null),
    delivery_details: paid ? deliveryDetails(session) : null,
  });
}

export async function syncRefund(refund: Stripe.Refund) {
  const intent =
    typeof refund.payment_intent === "string"
      ? refund.payment_intent
      : refund.payment_intent?.id;
  if (!intent || !refund.status || refund.currency !== "gbp") return;
  await rpc("md_sync_refund", {
    refund_id: refund.id,
    intent_id: intent,
    live: stripeLive(),
    refund_amount: refund.amount,
    refund_status: refund.status,
    created: new Date(refund.created * 1000).toISOString(),
  });
}
