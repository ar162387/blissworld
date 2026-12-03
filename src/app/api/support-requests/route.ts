import { isReturnReason } from "@/lib/support";
import { json, readJSON, sameOrigin } from "@/server/http";
import { uuid } from "@/server/stripe";
import { owner, supabase, throttle } from "@/server/supabase";

const requests = "/rest/v1/md_return_requests";
const pageSize = 25;

export async function POST(request: Request) {
  if (!sameOrigin(request))
    return json({ error: "Request could not be verified." }, 403);
  const input = (await readJSON(request, 16000).catch(() => null)) as {
    email?: unknown;
    reference?: unknown;
    reason?: unknown;
    message?: unknown;
    website?: unknown;
  } | null;
  const email = typeof input?.email === "string" ? input.email.trim() : "";
  const reference =
    typeof input?.reference === "string"
      ? input.reference.trim().toUpperCase()
      : "";
  const message =
    typeof input?.message === "string" ? input.message.trim() : "";
  const reason = input?.reason;

  if (input?.website) return json({ submitted: true }, 201);
  if (
    email.length > 200 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    !/^MD-[A-F0-9]{12}$/.test(reference) ||
    !isReturnReason(reason) ||
    message.length > 2000 ||
    !message
  )
    return json(
      { error: "Check your order reference, email and return details." },
      400,
    );

  try {
    await throttle(request, "return-request", 5, 3600);
    await supabase(requests, {
      method: "POST",
      body: JSON.stringify({
        email,
        order_reference: reference,
        reason,
        message,
      }),
    });
    return json({ submitted: true }, 201);
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("Too many requests"))
      return json({ error: "Too many requests. Please try again later." }, 429);
    return json(
      { error: "Your request could not be saved. Please try again." },
      503,
    );
  }
}

export async function GET(request: Request) {
  try {
    await owner();
  } catch {
    return json({ error: "Sign in to view return requests." }, 401);
  }
  const params = new URL(request.url).searchParams;
  const resolved = params.get("resolved") === "true";
  const page = Number(params.get("page") ?? 0);
  if (!Number.isSafeInteger(page) || page < 0 || page > 10000)
    return json({ error: "Inbox page is invalid." }, 400);
  try {
    const rows = await supabase(
      `${requests}?select=*&resolved=eq.${resolved}&order=created_at.${resolved ? "desc" : "asc"},id.asc&limit=${pageSize + 1}&offset=${page * pageSize}`,
    );
    return json({
      requests: rows.slice(0, pageSize),
      hasNext: rows.length > pageSize,
    });
  } catch {
    return json({ error: "Return requests could not be loaded." }, 503);
  }
}

export async function PATCH(request: Request) {
  if (!sameOrigin(request))
    return json({ error: "Request could not be verified." }, 403);
  try {
    await owner();
  } catch {
    return json({ error: "Sign in to update return requests." }, 401);
  }
  const input = (await readJSON(request, 1024).catch(() => null)) as {
    id?: unknown;
    resolved?: unknown;
  } | null;
  if (
    typeof input?.id !== "string" ||
    !uuid.test(input.id) ||
    typeof input.resolved !== "boolean"
  )
    return json({ error: "Return request update is invalid." }, 400);
  try {
    const rows = await supabase(`${requests}?id=eq.${input.id}`, {
      method: "PATCH",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({ resolved: input.resolved }),
    });
    if (!rows.length)
      return json({ error: "Return request was not found." }, 404);
    return json({ updated: true });
  } catch {
    return json({ error: "Return request could not be updated." }, 503);
  }
}
