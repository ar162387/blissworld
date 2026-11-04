import {
  connected,
  owner,
  rpc,
  setSession,
  supabase,
  throttle,
} from "@/server/supabase";
import { cookies } from "next/headers";
import { json, readJSON, sameOrigin } from "@/server/http";
export async function GET() {
  if (!connected()) return json({ connected: false, authenticated: false });
  try {
    const { user } = await owner();
    return json({ connected: true, authenticated: true, email: user.email });
  } catch {
    return json({ connected: true, authenticated: false });
  }
}
export async function POST(request: Request) {
  if (!sameOrigin(request))
    return json({ error: "Request could not be verified." }, 403);
  try {
    await throttle(request, "login", 10, 900);
    const input = (await readJSON(request, 4096)) as {
      email: string;
      password: string;
    };
    if (typeof input.email !== "string" || typeof input.password !== "string")
      throw new Error("Enter email and password.");
    const tokens = await supabase("/auth/v1/token?grant_type=password", {
      method: "POST",
      body: JSON.stringify({ email: input.email, password: input.password }),
    });
    const admins = await supabase(
      `/rest/v1/md_admins?user_id=eq.${encodeURIComponent(tokens.user.id)}&select=user_id`,
    );
    if (!admins.length) throw new Error("Owner access required.");
    await setSession(tokens);
    return json({ authenticated: true });
  } catch {
    return json(
      {
        error:
          "Sign-in failed. Check your email and password, or try again later.",
      },
      401,
    );
  }
}
export async function DELETE(request: Request) {
  if (!sameOrigin(request))
    return json({ error: "Request could not be verified." }, 403);
  const jar = await cookies();
  const access = jar.get("md_access")?.value;
  if (access)
    await supabase("/auth/v1/logout", {
      method: "POST",
      headers: { Authorization: `Bearer ${access}` },
    }).catch(() => {});
  jar.delete("md_access");
  jar.delete("md_refresh");
  return json({ authenticated: false });
}
