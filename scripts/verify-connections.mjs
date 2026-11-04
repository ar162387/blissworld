// Read-only checks for the exact Blissworld accounts. Never log credentials or response bodies.
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
const PROJECT = "aqddterdgxxqgzinignc";
const PROJECT_URL = `https://${PROJECT}.supabase.co`;
const CLOUD = "bvtfk8xc";
function role(key) {
  try {
    return JSON.parse(Buffer.from(key.split(".")[1], "base64url").toString())
      .role;
  } catch {
    return undefined;
  }
}
export async function checkConnections(env, request = fetch) {
  const results = [];
  const add = (name, status, detail) => results.push({ name, status, detail });
  const value = (name) => (env[name] ?? "").trim();
  async function check(name, url, options, expect) {
    try {
      const response = await request(url, {
        ...options,
        redirect: "error",
        signal: AbortSignal.timeout(15000),
      });
      if (!response.ok) {
        add(
          name,
          "FAIL",
          `HTTP ${response.status}${[401, 403].includes(response.status) ? " — credentials invalid or permission denied" : ""}`,
        );
        await response.body?.cancel();
        return;
      }
      if (expect) {
        const body = await response.json();
        if (!expect(body)) {
          add(name, "FAIL", "Unexpected response; access is not confirmed.");
          return;
        }
      } else await response.body?.cancel();
      add(name, "PASS", "Authenticated read-only access confirmed.");
    } catch (error) {
      add(
        name,
        "FAIL",
        `Connection could not be verified (${error?.name ?? "network error"}).`,
      );
    }
  }
  const url = value("NEXT_PUBLIC_SUPABASE_URL").replace(/\/$/, "");
  if (url !== PROJECT_URL)
    add(
      "Supabase target",
      "FAIL",
      `Set NEXT_PUBLIC_SUPABASE_URL to ${PROJECT_URL}.`,
    );
  else {
    const publishable =
      value("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY") ||
      value("NEXT_PUBLIC_SUPABASE_ANON_KEY");
    if (!publishable)
      add(
        "Supabase public API",
        "MISSING",
        "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
      );
    else if (!(
      publishable.startsWith("sb_publishable_") || role(publishable) === "anon"
    ))
      add(
        "Supabase public API",
        "FAIL",
        "Use a publishable or legacy anon key here, never a server secret.",
      );
    else
      await check("Supabase public API", `${PROJECT_URL}/auth/v1/health`, {
        headers: { apikey: publishable },
      });
    const secret =
      value("SUPABASE_SECRET_KEY") || value("SUPABASE_SERVICE_ROLE_KEY");
    if (!secret)
      add(
        "Supabase server API",
        "MISSING",
        "SUPABASE_SECRET_KEY (or SUPABASE_SERVICE_ROLE_KEY)",
      );
    else if (!(
      secret.startsWith("sb_secret_") || role(secret) === "service_role"
    ))
      add(
        "Supabase server API",
        "FAIL",
        "Use a secret or legacy service_role key.",
      );
    else {
      const headers = { apikey: secret };
      if (role(secret) === "service_role")
        headers.Authorization = `Bearer ${secret}`;
      await check("Supabase server API", `${PROJECT_URL}/rest/v1/`, {
        headers,
      });
    }
    const token = value("SUPABASE_ACCESS_TOKEN");
    if (!token)
      add(
        "Supabase schema access",
        "MISSING",
        "SUPABASE_ACCESS_TOKEN — required before database schema work.",
      );
    else
      await check(
        "Supabase schema access",
        `https://api.supabase.com/v1/projects/${PROJECT}/database/query`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            query: "SELECT 1 AS connection_ok;",
            read_only: true,
          }),
        },
        (body) => Array.isArray(body) && body[0]?.connection_ok === 1,
      );
  }
  if (value("CLOUDINARY_CLOUD_NAME") !== CLOUD)
    add("Cloudinary target", "FAIL", `Set CLOUDINARY_CLOUD_NAME to ${CLOUD}.`);
  else if (!value("CLOUDINARY_API_KEY") || !value("CLOUDINARY_API_SECRET"))
    add(
      "Cloudinary API",
      "MISSING",
      "CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET",
    );
  else
    await check(
      "Cloudinary API",
      `https://api.cloudinary.com/v1_1/${CLOUD}/ping`,
      {
        headers: {
          Authorization: `Basic ${Buffer.from(`${value("CLOUDINARY_API_KEY")}:${value("CLOUDINARY_API_SECRET")}`).toString("base64")}`,
        },
      },
      (body) => body?.status === "ok",
    );
  return results;
}
async function selfTest() {
  const env = {
    NEXT_PUBLIC_SUPABASE_URL: PROJECT_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test",
    SUPABASE_SECRET_KEY: "sb_secret_test",
    SUPABASE_ACCESS_TOKEN: "sbp_test",
    CLOUDINARY_CLOUD_NAME: CLOUD,
    CLOUDINARY_API_KEY: "123",
    CLOUDINARY_API_SECRET: "test-secret",
  };
  const calls = [];
  const request = async (url, options) => {
    calls.push({ url, options });
    return Response.json(
      url.endsWith("/ping")
        ? { status: "ok" }
        : url.endsWith("/database/query")
          ? [{ connection_ok: 1 }]
          : {},
    );
  };
  const successful = await checkConnections(env, request);
  assert.ok(successful.every((r) => r.status === "PASS"));
  assert.equal(calls.length, 4);
  assert.ok(
    calls.every(
      (c) =>
        !c.options.method ||
        c.options.method === "GET" ||
        JSON.parse(c.options.body).query === "SELECT 1 AS connection_ok;",
    ),
  );
  assert.equal(JSON.parse(calls[2].options.body).read_only, true);
  const rejected = await checkConnections(
    env,
    async () => new Response("", { status: 401 }),
  );
  assert.ok(rejected.every((r) => r.status === "FAIL"));
  const missing = await checkConnections(
    { NEXT_PUBLIC_SUPABASE_URL: PROJECT_URL, CLOUDINARY_CLOUD_NAME: CLOUD },
    () => {
      throw Error("No request should occur");
    },
  );
  assert.ok(missing.every((r) => r.status === "MISSING"));
  const wrong = await checkConnections(
    {
      ...env,
      NEXT_PUBLIC_SUPABASE_URL: "https://other.supabase.co",
      CLOUDINARY_CLOUD_NAME: "other",
    },
    () => {
      throw Error("No request should occur");
    },
  );
  assert.ok(wrong.every((r) => r.status === "FAIL"));
  const output = JSON.stringify([
    ...successful,
    ...rejected,
    ...missing,
    ...wrong,
  ]);
  assert.ok(
    !output.includes("test-secret") &&
      !output.includes("sb_secret_test") &&
      !output.includes("sbp_test"),
  );
  console.log(
    "Connection checker self-tests passed: read-only operations, target validation, failures, missing keys, and secret-safe output.",
  );
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  if (process.argv.includes("--self-test")) await selfTest();
  else {
    const results = await checkConnections(process.env);
    for (const result of results)
      console.log(
        `${result.status.padEnd(7)} ${result.name}: ${result.detail}`,
      );
    if (results.some((r) => r.status !== "PASS")) process.exitCode = 1;
  }
}
