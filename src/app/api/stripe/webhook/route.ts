import type Stripe from "stripe";
import { json } from "@/server/http";
import {
  settleCheckout,
  stripe,
  stripeLive,
  stripeReady,
  stripeSource,
  syncRefund,
} from "@/server/stripe";

export async function POST(request: Request) {
  if (!stripeReady())
    return json({ error: "Payment webhook is unavailable." }, 503);
  const signature = request.headers.get("stripe-signature");
  if (!signature) return json({ error: "Missing Stripe signature." }, 400);
  let event: Stripe.Event;
  try {
    event = stripe().webhooks.constructEvent(
      await request.text(),
      signature,
      process.env.STRIPE_WEBHOOK_SECRET!,
    );
  } catch {
    return json({ error: "Invalid Stripe signature." }, 400);
  }
  if (event.livemode !== stripeLive()) return json({ received: true });
  try {
    switch (event.type) {
      case "checkout.session.completed":
      case "checkout.session.async_payment_succeeded":
      case "checkout.session.async_payment_failed":
      case "checkout.session.expired": {
        if (event.data.object.metadata?.source !== stripeSource) break;
        const session = await stripe().checkout.sessions.retrieve(
          event.data.object.id,
        );
        await settleCheckout(
          session,
          event.type === "checkout.session.async_payment_failed",
        );
        if (
          session.payment_status === "paid" &&
          typeof session.payment_intent === "string"
        ) {
          for await (const refund of stripe().refunds.list({
            payment_intent: session.payment_intent,
          }))
            await syncRefund(refund);
        }
        break;
      }
      case "refund.created":
      case "refund.updated":
      case "refund.failed":
        await syncRefund(await stripe().refunds.retrieve(event.data.object.id));
        break;
    }
    return json({ received: true });
  } catch {
    console.error("Stripe webhook processing failed", event.type, event.id);
    return json({ error: "Could not process Stripe event." }, 503);
  }
}
