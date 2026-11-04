import { owner } from "@/server/supabase";
import { registerImage } from "@/server/cloudinary";
import { json, readJSON, sameOrigin } from "@/server/http";
export async function POST(request: Request) {
  if (!sameOrigin(request))
    return json({ error: "Request could not be verified." }, 403);
  try {
    await owner();
    const input = (await readJSON(request, 2048)) as { publicId: string };
    return json(await registerImage(input.publicId));
  } catch (e) {
    return json(
      {
        error:
          e instanceof Error ? e.message : "Image could not be registered.",
      },
      400,
    );
  }
}
