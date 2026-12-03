import { totals, type DemoData } from "@/lib/commerce";
import { json, readJSON, sameOrigin } from "@/server/http";
import { owner, rpc, supabase, throttle } from "@/server/supabase";
import { uuid, validBag } from "@/server/stripe";
import { shippingCountry } from "@/lib/international-shipping";

const requests = "/rest/v1/md_delivery_requests";

export async function POST(request: Request) {
  if (!sameOrigin(request))
    return json({ error: "Request could not be verified." }, 403);
  try {
    const input = (await readJSON(request, 25000)) as {
      email?: unknown;
      postcode?: unknown;
      cart?: unknown;
      country?: unknown;
    } | null;
    const email = typeof input?.email === "string" ? input.email.trim() : "";
    const postcode =
      typeof input?.postcode === "string"
        ? input.postcode.trim().toUpperCase()
        : "";
    if (
      email.length > 200 ||
      !/^\S+@\S+\.\S+$/.test(email) ||
      postcode.length > 30 ||
      !validBag(input?.cart)
    )
      return json(
        {
          error: "Enter a valid email address and an available basket.",
        },
        400,
      );
    await throttle(request, "delivery-request", 4, 3600);
    const { data } = (await rpc("md_snapshot", { include_private: false })) as {
      data: DemoData;
    };
    const country = shippingCountry(
      input.country,
      data.settings.internationalShipping,
    );
    const localPostcode = postcode.replace(/\s+/g, "");
    if (
      !country ||
      (country === "GB" &&
        !/^(?:GIR0AA|[A-Z]{1,2}\d[A-Z\d]?\d[A-Z]{2})$/.test(localPostcode))
    )
      return json({ error: "Check your delivery country and postcode." }, 400);
    const quote = totals({ ...data, cart: input.cart }, country);
    if (
      quote.lines.length !== input.cart.length ||
      quote.deliveryQuote?.kind !== "manual"
    )
      return json(
        {
          error:
            "Your delivery options changed. Refresh and review your basket.",
        },
        409,
      );
    await supabase(requests, {
      method: "POST",
      body: JSON.stringify({
        email,
        postcode:
          country === "GB"
            ? `${localPostcode.slice(0, -3)} ${localPostcode.slice(-3)}`
            : postcode,
        country,
        subtotal: quote.subtotal,
        basket: quote.lines.map(({ name, attributes, sku, quantity }) => ({
          name,
          attributes,
          sku,
          quantity,
        })),
      }),
    });
    return json({ submitted: true }, 201);
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("Too many requests"))
      return json({ error: "Too many requests. Please try again later." }, 429);
    return json(
      { error: "Your delivery request could not be saved. Try again." },
      503,
    );
  }
}

export async function GET() {
  try {
    await owner();
  } catch {
    return json({ error: "Sign in to view delivery requests." }, 401);
  }
  try {
    return json(
      await supabase(
        `${requests}?select=*&resolved=eq.false&order=created_at.asc&limit=100`,
      ),
    );
  } catch {
    return json({ error: "Delivery requests could not be loaded." }, 503);
  }
}

export async function PATCH(request: Request) {
  if (!sameOrigin(request))
    return json({ error: "Request could not be verified." }, 403);
  try {
    await owner();
  } catch {
    return json({ error: "Sign in to update delivery requests." }, 401);
  }
  try {
    const input = (await readJSON(request, 1024)) as { id?: unknown } | null;
    if (typeof input?.id !== "string" || !uuid.test(input.id))
      return json({ error: "Delivery request is invalid." }, 400);
    await supabase(`${requests}?id=eq.${input.id}`, {
      method: "PATCH",
      body: JSON.stringify({ resolved: true }),
    });
    return json({ resolved: true });
  } catch {
    return json({ error: "Delivery request could not be updated." }, 503);
  }
}
