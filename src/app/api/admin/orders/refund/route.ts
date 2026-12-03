import { json, readJSON, sameOrigin } from "@/server/http";
import { owner, rpc, ServiceError } from "@/server/supabase";
import {
  stripe,
  stripeOrder,
  stripeReady,
  syncRefund,
  uuid,
} from "@/server/stripe";

export async function POST(request: Request) {
  if (!sameOrigin(request))
    return json({ error: "Request could not be verified." }, 403);
  try {
    await owner();
  } catch {
    return json({ error: "Sign in again to manage refunds." }, 401);
  }
  if (!stripeReady())
    return json({ error: "Stripe refunds are unavailable." }, 503);
  try {
    const input = (await readJSON(request, 2048)) as {
      id: string;
      attempt: string;
      amount: number;
    };
    if (
      !/^MD-[A-F0-9]{12}$/.test(input?.id) ||
      !uuid.test(input.attempt) ||
      !Number.isSafeInteger(input.amount) ||
      input.amount <= 0
    )
      return json({ error: "Enter a valid refund amount." }, 400);
    const order = await stripeOrder("id", input.id);
    if (!order?.stripe_payment_intent_id || input.amount > order.total)
      return json(
        {
          error:
            "This refund exceeds the payment or the payment could not be found.",
        },
        409,
      );
    const refunds = stripe().refunds.list({
      payment_intent: order.stripe_payment_intent_id,
    });
    let previous;
    for await (const refund of refunds) {
      if (refund.metadata?.marvdeluxe_refund_attempt === input.attempt) {
        previous = refund;
        break;
      }
    }
    if (previous && previous.amount !== input.amount)
      return json(
        { error: "That refund attempt already has a different amount." },
        409,
      );
    const refund =
      previous ??
      (await stripe().refunds.create(
        {
          payment_intent: order.stripe_payment_intent_id,
          amount: input.amount,
          reason: "requested_by_customer",
          metadata: { marvdeluxe_refund_attempt: input.attempt },
        },
        { idempotencyKey: `marvdeluxe-refund-${order.id}-${input.attempt}` },
      ));
    await syncRefund(refund);
    return json({
      refund: { id: refund.id, status: refund.status },
      snapshot: await rpc("md_snapshot", { include_private: true }),
    });
  } catch (error) {
    if (error instanceof ServiceError)
      return json(
        {
          error:
            "Refund status could not be saved. Retry this same refund to check its status.",
        },
        503,
      );
    const code =
      error && typeof error === "object" && "code" in error ? error.code : null;
    if (code === "charge_already_refunded" || code === "amount_too_large")
      return json(
        { error: "That amount exceeds the remaining refundable balance." },
        409,
      );
    return json(
      {
        error:
          "Stripe could not confirm the refund. Retry this same refund to check its status.",
      },
      503,
    );
  }
}
