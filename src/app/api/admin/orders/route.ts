import { owner, rpc } from "@/server/supabase";
import { json, readJSON, sameOrigin } from "@/server/http";
export async function PATCH(request: Request) {
  if (!sameOrigin(request))
    return json({ error: "Request could not be verified." }, 403);
  try {
    await owner();
  } catch {
    return json({ error: "Sign in again to manage orders." }, 401);
  }
  try {
    const input = (await readJSON(request, 4096)) as {
      id: string;
      status: string;
    };
    return json(
      await rpc("md_order_status", { oid: input.id, new_status: input.status }),
    );
  } catch (e) {
    return json(
      { error: e instanceof Error ? e.message : "Order could not be updated." },
      400,
    );
  }
}
