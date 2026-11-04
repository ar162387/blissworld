async function request(url, options) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await fetch(url, options);
    } catch (error) {
      if (attempt >= 2)
        throw new Error(
          "Service network connection failed after three attempts.",
        );
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
  }
}
export const project = "aqddterdgxxqgzinignc";
export const base = `https://${project}.supabase.co`;
export async function management(query, readOnly = true) {
  const response = await request(
    `https://api.supabase.com/v1/projects/${project}/database/query`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.SUPABASE_ACCESS_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ query, read_only: readOnly }),
      signal: AbortSignal.timeout(45000),
    },
  );
  if (!response.ok)
    throw new Error(
      `Supabase management HTTP ${response.status}: ${(await response.text()).slice(0, 1000)}`,
    );
  return response.json();
}
export async function service(path, options = {}) {
  const key =
    process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  const response = await request(`${base}${path}`, {
    ...options,
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      ...options.headers,
    },
    signal: AbortSignal.timeout(30000),
  });
  if (!response.ok)
    throw new Error(
      `Supabase service HTTP ${response.status}: ${(await response.text()).slice(0, 700)}`,
    );
  const text = await response.text();
  return text ? JSON.parse(text) : null;
}
