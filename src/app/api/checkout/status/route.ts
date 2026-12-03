import { json, readJSON, sameOrigin } from "@/server/http";
import { throttle } from "@/server/supabase";
import {
  sessionId,
  settleCheckout,
  stripe,
  stripeOrder,
  stripeReady,
} from "@/server/stripe";

export async function POST(request: Request) {
  if (!sameOrigin(request))
    return json({ error: "Request could not be verified." }, 403);
  if (!stripeReady())
    return json(
      { error: "Payment confirmation is temporarily unavailable." },
      503,
    );
  try {
    const input = (await readJSON(request, 1024)) as { session: string };
    if (!sessionId.test(input?.session))
      return json({ error: "Checkout reference is invalid." }, 400);
    await throttle(request, "checkout-status", 60, 900);
    let order = await stripeOrder("stripe_session_id", input.session);
    if (!order) return json({ error: "Checkout could not be found." }, 404);
    if (order.payment_status === "pending") {
      await settleCheckout(
        await stripe().checkout.sessions.retrieve(input.session),
      );
      order = (await stripeOrder("stripe_session_id", input.session)) ?? order;
    }
    return json({
      id: order.id,
      status: order.payment_status,
      total: order.total,
      attempt: order.request_id,
    });
  } catch {
    return json(
      { error: "Payment confirmation is temporarily unavailable." },
      503,
    );
  }
}
