import { connected, rpc } from "@/server/supabase";
import { acceptsOrderRequests, stripeReady } from "@/server/stripe";
import { json, publicJson } from "@/server/http";
export const dynamic = "force-dynamic";
export async function GET() {
  if (!connected()) return json({ connected: false });
  try {
    return publicJson({
      connected: true,
      onlineCheckout: stripeReady(),
      orderRequests: acceptsOrderRequests(),
      ...(await rpc("md_snapshot", { include_private: false })),
    });
  } catch {
    return json(
      { error: "The store could not be loaded. Please try again." },
      503,
    );
  }
}
