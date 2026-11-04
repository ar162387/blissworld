import { owner, supabase, setSession } from "@/server/supabase";
import { json, readJSON, sameOrigin } from "@/server/http";
export async function POST(request: Request) {
  if (!sameOrigin(request))
    return json({ error: "Request could not be verified." }, 403);
  try {
    const { user, access } = await owner();
    const input = (await readJSON(request, 4096)) as {
      currentPassword: string;
      password: string;
    };
    if (
      typeof input.password !== "string" ||
      input.password.length < 12 ||
      input.password.length > 128 ||
      typeof input.currentPassword !== "string"
    )
      throw new Error("Use a new password with at least 12 characters.");
    await supabase("/auth/v1/token?grant_type=password", {
      method: "POST",
      body: JSON.stringify({
        email: user.email,
        password: input.currentPassword,
      }),
    });
    await supabase("/auth/v1/user", {
      method: "PUT",
      headers: { Authorization: `Bearer ${access}` },
      body: JSON.stringify({ password: input.password }),
    });
    await setSession(
      await supabase("/auth/v1/token?grant_type=password", {
        method: "POST",
        body: JSON.stringify({ email: user.email, password: input.password }),
      }),
    );
    return json({ ok: true });
  } catch (e) {
    return json(
      {
        error:
          e instanceof Error ? e.message : "Password could not be changed.",
      },
      400,
    );
  }
}
