export function sameOrigin(request: Request) {
  const url = new URL(request.url);
  const expected =
    process.env.SITE_ORIGIN ||
    process.env.BLISS_SITE_ORIGIN ||
    `${url.protocol}//${request.headers.get("host") || url.host}`;
  return (
    request.headers.get("origin") === expected &&
    request.headers.get("sec-fetch-site") !== "cross-site"
  );
}
export async function readJSON(
  request: Request,
  limit: number,
): Promise<unknown> {
  if (!request.headers.get("content-type")?.startsWith("application/json"))
    throw new Error("Use JSON content.");
  if (Number(request.headers.get("content-length")) > limit || !request.body)
    throw new Error("Request too large.");
  const reader = request.body.getReader();
  let length = 0;
  const chunks: Uint8Array[] = [];
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.byteLength;
    if (length > limit) {
      await reader.cancel();
      throw new Error("Request too large.");
    }
    chunks.push(value);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}
export function json(value: unknown, status = 200) {
  return Response.json(value, {
    status,
    headers: {
      "Cache-Control": "no-store",
      Vary: "Cookie",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
