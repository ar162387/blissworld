import { owner, rpc, ServiceError } from "@/server/supabase";
import { json, readJSON, sameOrigin } from "@/server/http";
import { validDemo } from "@/lib/validation";
import { cleanupPending } from "@/server/cloudinary";
export async function GET() {
  try {
    await owner();
    await cleanupPending().catch(() => {});
    return json(await rpc("md_snapshot", { include_private: true }));
  } catch (error) {
    const unavailable = error instanceof ServiceError && error.status >= 500;
    return json(
      {
        error: unavailable
          ? "The store connection is temporarily unavailable. Please try again."
          : "Sign in to manage this store.",
      },
      unavailable ? 503 : 401,
    );
  }
}
export async function PUT(request: Request) {
  if (!sameOrigin(request))
    return json({ error: "Request could not be verified." }, 403);
  try {
    await owner();
  } catch {
    return json({ error: "Sign in again before saving." }, 401);
  }
  try {
    const input = (await readJSON(request, 3 * 1024 * 1024)) as {
      data: unknown;
      revision: number;
    };
    if (!validDemo(input.data) || !Number.isSafeInteger(input.revision))
      throw new Error(
        "Check product combinations, stock, prices and categories.",
      );
    const serialized = JSON.stringify(input.data.catalogue);
    if (/media:|data:image|blob:/.test(serialized))
      throw new Error("Upload local images to Cloudinary before saving.");
    const result = await rpc("md_save_state", {
      input: input.data,
      expected_revision: input.revision,
    });
    await cleanupPending().catch(() => {});
    return json(result);
  } catch (e) {
    return json(
      { error: e instanceof Error ? e.message : "Changes could not be saved." },
      409,
    );
  }
}
