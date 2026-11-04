import { rpc, throttle } from "@/server/supabase";
import { json, readJSON, sameOrigin } from "@/server/http";
export async function POST(request: Request) {
  if (!sameOrigin(request))
    return json({ error: "Request could not be verified." }, 403);
  try {
    await throttle(request, "order", 12, 900);
    const x = (await readJSON(request, 30000)) as {
      requestId: string;
      customer: Record<string, string>;
      cart: unknown[];
      total: number;
      lines: unknown[];
    };
    if (
      !/^[a-f0-9-]{36}$/i.test(x.requestId) ||
      !Array.isArray(x.cart) ||
      x.cart.length > 50 ||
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
    return json(
      await rpc("md_place_order", {
        request_id: x.requestId,
        customer: x.customer,
        cart: x.cart,
        expected_total: x.total,
        expected_lines: x.lines,
      }),
    );
  } catch (e) {
    return json(
      { error: e instanceof Error ? e.message : "Order could not be placed." },
      409,
    );
  }
}
