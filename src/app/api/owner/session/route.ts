import { cookies } from "next/headers";
import { authenticated, configured, checkPassword, allowLoginAttempt, clearLoginAttempts, beginSession, endSession, COOKIE, SESSION_SECONDS } from "@/server/auth";
import { json, sameOrigin, readJSON } from "@/server/http";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET() { return json({ authenticated: await authenticated(), configured: configured() }); }
export async function POST(request: Request) {
  if (!sameOrigin(request)) return json({ error: "This sign-in request could not be verified." }, 403);
  if (!configured()) return json({ error: "Owner access has not been configured on this server." }, 503);
  if (!allowLoginAttempt()) return json({ error: "Too many sign-in attempts. Please try again in 15 minutes." }, 429);
  try {
    const input = await readJSON(request, 4096) as { password?: unknown } | null;
    if (typeof input?.password !== "string" || input.password.length > 128 || !(await checkPassword(input.password))) return json({ error: "The password is incorrect. Please try again." }, 401);
    await endSession();
    const token = beginSession();
    clearLoginAttempts();
    (await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: "strict", secure: process.env.NODE_ENV === "production" || new URL(request.url).protocol === "https:", path: "/", maxAge: SESSION_SECONDS });
    return json({ authenticated: true });
  } catch { return json({ error: "Sign-in could not be completed. Please try again." }, 400); }
}
export async function DELETE(request: Request) {
  if (!sameOrigin(request)) return json({ error: "This request could not be verified." }, 403);
  await endSession();
  (await cookies()).delete(COOKIE);
  return json({ authenticated: false });
}
