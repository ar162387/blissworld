import { json, readJSON, sameOrigin } from "@/server/http";
import { throttle } from "@/server/supabase";
import {
  settleCheckout,
  stripe,
  stripeOrder,
  stripeReady,
  uuid,
} from "@/server/stripe";

export async function POST(request: Request) {
  if (!sameOrigin(request))
    return json({ error: "Request could not be verified." }, 403);
  if (!stripeReady())
    return json({ error: "Checkout is temporarily unavailable." }, 503);
  try {
    const input = (await readJSON(request, 1024)) as { requestId: string };
    if (!uuid.test(input?.requestId))
      return json({ error: "Invalid checkout attempt." }, 400);
    await throttle(request, "checkout-cancel", 20, 900);
    const order = await stripeOrder("request_id", input.requestId);
    if (!order) return json({ cancelled: true });
    let session = await stripe().checkout.sessions.retrieve(
      order.stripe_session_id,
    );
    if (session.status === "open") {
      try {
        session = await stripe().checkout.sessions.expire(session.id);
      } catch {
        session = await stripe().checkout.sessions.retrieve(session.id);
        if (session.status === "open")
          throw new Error("Could not expire checkout.");
      }
    }
    await settleCheckout(session);
    return json(
      session.status === "expired"
        ? { cancelled: true }
        : { receipt: session.id },
    );
  } catch {
    return json({ error: "Could not close checkout. Please try again." }, 503);
  }
}
