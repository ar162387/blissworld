import { owner, throttle } from "@/server/supabase";
import { uploadSignature } from "@/server/cloudinary";
import { json, sameOrigin } from "@/server/http";
export async function POST(request: Request) {
  if (!sameOrigin(request))
    return json({ error: "Request could not be verified." }, 403);
  try {
    await owner();
    await throttle(request, "upload", 120, 3600);
    return json(uploadSignature());
  } catch {
    return json({ error: "Sign in to upload images." }, 401);
  }
}
