import "server-only";
import { cookies } from "next/headers";
const URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY =
  process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
export const connected = () => !!URL && !!KEY;
export class ServiceError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}
export async function supabase(path: string, options: RequestInit = {}) {
  if (!connected())
    throw new ServiceError("Database connection is not configured.", 503);
  const readOnly =
    !options.method ||
    options.method === "GET" ||
    path === "/rest/v1/rpc/md_snapshot";
  let response: Response | undefined;
  for (let attempt = 0; attempt < (readOnly ? 2 : 1); attempt++) {
    try {
      response = await fetch(`${URL}${path}`, {
        ...options,
        headers: {
          apikey: KEY!,
          ...(!KEY!.startsWith("sb_secret_")
            ? { Authorization: `Bearer ${KEY!}` }
            : {}),
          "Content-Type": "application/json",
          ...options.headers,
        },
        cache: "no-store",
        signal: AbortSignal.timeout(25000),
      });
      if (!(readOnly && response.status >= 500 && attempt === 0)) break;
    } catch {
      if (!readOnly || attempt > 0)
        throw new ServiceError(
          "The store connection is temporarily unavailable. Please try again.",
          503,
        );
    }
  }
  if (!response)
    throw new ServiceError(
      "The store connection is temporarily unavailable. Please try again.",
      503,
    );
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new ServiceError(
      error.message ||
        error.msg ||
        error.error_description ||
        `Database request failed (${response.status}).`,
      response.status,
    );
  }
  const text = await response.text();
  return text ? JSON.parse(text) : null;
}
export const rpc = (name: string, body: unknown) =>
  supabase(`/rest/v1/rpc/${name}`, {
    method: "POST",
    body: JSON.stringify(body),
  });
export async function setSession(tokens: {
  access_token: string;
  refresh_token: string;
}) {
  const jar = await cookies();
  const options = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
  };
  jar.set("md_access", tokens.access_token, { ...options, maxAge: 3600 });
  jar.set("md_refresh", tokens.refresh_token, {
    ...options,
    maxAge: 60 * 60 * 24 * 14,
  });
}
export async function owner() {
  const jar = await cookies();
  let access = jar.get("md_access")?.value;
  let user;
  try {
    if (access)
      user = await supabase("/auth/v1/user", {
        headers: { Authorization: `Bearer ${access}` },
      });
  } catch (error) {
    if (!(error instanceof ServiceError) || ![401, 403].includes(error.status))
      throw error;
  }
  if (!user) {
    const refresh = jar.get("md_refresh")?.value;
    if (!refresh) throw new ServiceError("Sign in to manage the store.", 401);
    const tokens = await supabase("/auth/v1/token?grant_type=refresh_token", {
      method: "POST",
      body: JSON.stringify({ refresh_token: refresh }),
    });
    await setSession(tokens);
    access = tokens.access_token;
    user = tokens.user;
  }
  const admins = await supabase(
    `/rest/v1/md_admins?user_id=eq.${encodeURIComponent(user.id)}&select=user_id`,
  );
  if (!admins?.length)
    throw new ServiceError("This account does not have owner access.", 403);
  return { user, access };
}
export async function throttle(
  request: Request,
  action: string,
  max: number,
  seconds: number,
) {
  const { createHash } = await import("node:crypto");
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const bucket = createHash("sha256").update(`${action}:${ip}`).digest("hex");
  if (!(await rpc("md_throttle", { bucket, max_attempts: max, seconds })))
    throw new Error("Too many requests. Please try again later.");
}
