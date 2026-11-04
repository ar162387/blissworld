import { authenticated } from "@/server/auth";
import { readCatalogue, writeCatalogue } from "@/server/database";
import { json, sameOrigin, readJSON } from "@/server/http";
import { validateStore } from "@/data/store";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET() { return json(readCatalogue(await authenticated())); }
export async function PUT(request: Request) {
  if (!sameOrigin(request)) return json({ error: "This request could not be verified. Reload the editor and try again." }, 403);
  if (!(await authenticated())) return json({ error: "Sign in again before saving your changes." }, 401);
  try {
    const input = await readJSON(request, 12 * 1024 * 1024) as { store?: unknown; revision?: number } | null;
    if (!input || !validateStore(input.store) || !Number.isSafeInteger(input.revision) || input.revision! < 1) return json({ error: "Check your catalogue details and prices before saving." }, 400);
    const saved = writeCatalogue(input.store, input.revision!);
    if (!saved) return json({ error: "The catalogue was updated in another session. Reload the saved catalogue before making further changes." }, 409);
    return json(saved);
  } catch { return json({ error: "The catalogue could not be saved. Check the file format and keep uploaded images below 12 MB in total." }, 400); }
}
