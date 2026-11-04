import { connected, rpc } from "@/server/supabase";
import { json } from "@/server/http";
export const dynamic = "force-dynamic";
export async function GET() {
  if (!connected()) return json({ connected: false });
  try {
    return json({
      connected: true,
      ...(await rpc("md_snapshot", { include_private: false })),
    });
  } catch {
    return json(
      { error: "The store could not be loaded. Please try again." },
      503,
    );
  }
}
