import { rpc, ServiceError, throttle } from "@/server/supabase";
import { json, readJSON, sameOrigin } from "@/server/http";
import {
  acceptsOrderRequests,
  settleCheckout,
  stripe,
  stripeLive,
  stripeOrder,
  stripeReady,
  stripeSource,
  uuid,
  validBag,
} from "@/server/stripe";
import { isDeliveryPhone, totals, type DemoData } from "@/lib/commerce";
import { shippingCountry } from "@/lib/international-shipping";

export async function POST(request: Request) {
  if (!sameOrigin(request))
    return json({ error: "Request could not be verified." }, 403);
  if (acceptsOrderRequests()) return placeOrderRequest(request);
  if (!stripeReady())
    return json({ error: "Online checkout is temporarily unavailable." }, 503);
  try {
    await throttle(request, "checkout", 12, 900);
    const input = (await readJSON(request, 25000)) as {
      requestId: string;
      created: number;
      cart: unknown;
      total: number;
      deliveryBand?: string;
      parcelCount?: number;
      country?: string;
    };
    if (!uuid.test(input?.requestId))
      return json({ error: "Invalid checkout attempt." }, 400);
    const requestedCountry = input.country === undefined ? "GB" : input.country;
    if (
      typeof requestedCountry !== "string" ||
      !/^[A-Z]{2}$/.test(requestedCountry)
    )
      return json({ error: "Choose a delivery country." }, 400);
    const existing = await stripeOrder("request_id", input.requestId);
    if (existing) {
      const session = await stripe().checkout.sessions.retrieve(
        existing.stripe_session_id,
      );
      if ((session.metadata?.delivery_country ?? "GB") !== requestedCountry)
        return json(
          {
            error: "Close this checkout before changing its delivery country.",
          },
          409,
        );
      if (
        session.status === "open" &&
        session.url &&
        existing.payment_status === "pending"
      )
        return json({ url: session.url });
      await settleCheckout(session);
      return json({ receipt: session.id });
    }

    const now = Math.floor(Date.now() / 1000);
    if (
      !Number.isSafeInteger(input.created) ||
      input.created > now + 60 ||
      input.created < now - 600 ||
      !validBag(input.cart) ||
      !Number.isSafeInteger(input.total)
    )
      return json({ error: "Start again with your current bag." }, 400);

    const { data } = (await rpc("md_snapshot", { include_private: false })) as {
      data: DemoData;
    };
    const country = shippingCountry(
      requestedCountry,
      data.settings.internationalShipping,
    );
    if (!country)
      return json({ error: "Choose an available delivery country." }, 400);
    const service =
      country === "GB" ? "Royal Mail Tracked 48" : "Royal Mail International";
    const quote = totals({ ...data, cart: input.cart }, country);
    if (quote.deliveryQuote?.kind === "manual")
      return json(
        { error: "This basket needs a delivery quote before payment." },
        409,
      );
    const band = quote.deliveryQuote?.band;
    if (
      quote.lines.length !== input.cart.length ||
      quote.total !== input.total ||
      band !== input.deliveryBand ||
      quote.deliveryQuote?.parcels?.length !== input.parcelCount
    )
      return json({ error: "Your bag changed. Review it before paying." }, 409);
    if (quote.total < 30)
      return json(
        { error: "Checkout requires an order total of at least £0.30." },
        409,
      );

    const origin = request.headers.get("origin");
    if (!origin) return json({ error: "Checkout origin is unavailable." }, 503);
    const session = await stripe().checkout.sessions.create(
      {
        mode: "payment",
        branding_settings: { display_name: "MarvDeluxe" },
        integration_identifier: "marvdeluxe_checkout_jfpmvqtx",
        client_reference_id: input.requestId,
        metadata: { source: stripeSource, delivery_country: country },
        payment_intent_data: {
          metadata: { source: stripeSource, checkout_attempt: input.requestId },
        },
        adaptive_pricing: { enabled: false },
        phone_number_collection: { enabled: true },
        shipping_address_collection: { allowed_countries: [country] },
        line_items: quote.lines.map((line) => ({
          quantity: line.quantity,
          price_data: {
            currency: "gbp",
            unit_amount: line.price,
            product_data: { name: line.name, description: line.attributes },
          },
        })),
        shipping_options: [
          {
            shipping_rate_data: {
              type: "fixed_amount",
              display_name: quote.deliveryQuote?.parcels
                ? `${quote.delivery ? service : "Free delivery"} · ${quote.deliveryQuote.name}`
                : quote.delivery
                  ? quote.deliveryQuote
                    ? `${service} · ${quote.deliveryQuote.name}`
                    : "Standard delivery"
                  : "Free delivery",
              fixed_amount: { amount: quote.delivery, currency: "gbp" },
            },
          },
        ],
        expires_at: input.created + 45 * 60,
        success_url: `${origin}/checkout/return?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${origin}/checkout?cancelled=1`,
      },
      { idempotencyKey: `marvdeluxe-checkout-${input.requestId}` },
    );

    if (
      session.livemode !== stripeLive() ||
      session.amount_total !== quote.total ||
      !session.url ||
      session.status !== "open"
    )
      throw new Error("Stripe checkout did not match the store quote.");
    // The URL stays server-side until the inventory reservation commits.
    const reservation = {
      attempt: input.requestId,
      session_id: session.id,
      live: session.livemode,
      bag: input.cart,
      amount: quote.total,
      quote: quote.lines,
    };
    await (band
      ? rpc("md_reserve_shipped_checkout", {
          ...reservation,
          shipping_quote: {
            band,
            parcels: quote.deliveryQuote?.parcels,
            policy: data.settings.shipping,
            freeDelivery: data.settings.freeDelivery,
            country,
            internationalVersion:
              country === "GB"
                ? undefined
                : data.settings.internationalShipping?.version,
          },
        })
      : rpc("md_reserve_checkout", reservation));
    return json({ url: session.url });
  } catch (error) {
    if (error instanceof ServiceError && error.status === 400)
      return json(
        { error: "Prices or stock changed. Review your bag before paying." },
        409,
      );
    if (error instanceof Error && error.message.startsWith("Too many requests"))
      return json({ error: error.message }, 429);
    return json(
      { error: "Checkout could not be opened. Please try again." },
      503,
    );
  }
}

async function placeOrderRequest(request: Request) {
  try {
    await throttle(request, "order", 12, 900);
    const x = (await readJSON(request, 30000)) as {
      requestId: string;
      customer: Record<string, string>;
      cart: unknown;
      total: number;
      lines: unknown[];
    };
    if (
      !uuid.test(x?.requestId) ||
      !validBag(x.cart) ||
      !Array.isArray(x.lines) ||
      !x.customer ||
      !["name", "email", "address", "city", "postcode", "country"].every(
        (k) =>
          typeof x.customer[k] === "string" &&
          x.customer[k].trim().length > 0 &&
          x.customer[k].length <= 250,
      ) ||
      !/^\S+@\S+\.\S+$/.test(x.customer.email) ||
      !Number.isSafeInteger(x.total)
    )
      throw new Error("Check your bag and delivery details.");
    if (!isDeliveryPhone(x.customer.phone))
      return json({ error: "Enter a valid phone number for delivery." }, 400);
    const { data } = (await rpc("md_snapshot", { include_private: false })) as {
      data: DemoData;
    };
    const quote = totals({ ...data, cart: x.cart });
    if (
      quote.deliveryQuote?.kind === "manual" ||
      quote.total !== x.total ||
      quote.lines.length !== x.cart.length
    )
      return json(
        { error: "Your bag or delivery changed. Review it before ordering." },
        409,
      );
    const order = {
      request_id: x.requestId,
      customer: { ...x.customer, phone: x.customer.phone.trim() },
      cart: x.cart,
      expected_total: x.total,
      expected_lines: quote.lines,
    };
    return json(
      quote.deliveryQuote
        ? await rpc("md_place_priced_order", {
            ...order,
            shipping_quote: {
              band: quote.deliveryQuote.band,
              parcels: quote.deliveryQuote.parcels,
              policy: data.settings.shipping,
              freeDelivery: data.settings.freeDelivery,
            },
          })
        : await rpc("md_place_order", order),
    );
  } catch {
    return json(
      {
        error:
          "Order request could not be placed. Check your bag and delivery details.",
      },
      409,
    );
  }
}
