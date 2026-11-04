async function retryFetch(...args) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await fetch(...args);
    } catch (e) {
      if (attempt >= 2)
        throw new Error(
          "Cloudinary network connection failed; rerun the seed to resume.",
        );
    }
  }
}
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { moduleUrl } from "./lib/load-typescript.mjs";
import { service } from "./lib/project-api.mjs";
const { seedData, defaultSettings } = await import(
  moduleUrl("src/lib/commerce.ts")
);
const { validDemo } = await import(moduleUrl("src/lib/validation.ts"));
const existing = await service("/rest/v1/md_products?select=id&limit=1");
if (existing.length) {
  console.log(
    "The connected store already has products. Seed skipped to preserve owner changes.",
  );
  process.exit(0);
}
const data = seedData();
data.orders = [];
data.cart = [];
data.discounts = [];
for (const p of data.catalogue.products)
  for (const v of p.combinations) v.stock = 0;
const images = new Set();
JSON.stringify(data, (_k, value) => {
  if (typeof value === "string" && value.startsWith("/images/"))
    images.add(value);
  return value;
});
fs.mkdirSync(".data", { recursive: true });
const file = ".data/cloudinary-seed.json";
const map = fs.existsSync(file)
  ? JSON.parse(fs.readFileSync(file, "utf8"))
  : {};
async function upload(src) {
  if (map[src]) return;
  const bytes = fs.readFileSync(path.join("public", src));
  const hash = createHash("sha256").update(bytes).digest("hex").slice(0, 12);
  const params = {
    public_id: `marvdeluxe/catalogue/${path.basename(src, path.extname(src))}-${hash}`,
    timestamp: Math.floor(Date.now() / 1000),
    format: "webp",
    transformation: "c_limit,h_1600,w_1600,q_auto:good",
    overwrite: "false",
  };
  const signature = createHash("sha1")
    .update(
      Object.entries(params)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([k, v]) => `${k}=${v}`)
        .join("&") + process.env.CLOUDINARY_API_SECRET,
    )
    .digest("hex");
  const form = new FormData();
  for (const [k, v] of Object.entries(params)) form.set(k, String(v));
  form.set("signature", signature);
  form.set("api_key", process.env.CLOUDINARY_API_KEY);
  form.set("file", new Blob([bytes]), path.basename(src));
  const response = await retryFetch(
    "https://api.cloudinary.com/v1_1/bvtfk8xc/image/upload",
    { method: "POST", body: form, signal: AbortSignal.timeout(60000) },
  );
  if (!response.ok)
    throw new Error(
      `Cloudinary upload failed for ${src}: HTTP ${response.status}`,
    );
  const asset = await response.json();
  const url = `https://res.cloudinary.com/bvtfk8xc/image/upload/f_auto,q_auto,c_limit,w_1600/v${asset.version}/${asset.public_id}.${asset.format}`;
  await service("/rest/v1/md_media?on_conflict=public_id", {
    method: "POST",
    headers: { Prefer: "resolution=merge-duplicates" },
    body: JSON.stringify({
      id: asset.asset_id,
      public_id: asset.public_id,
      url,
    }),
  });
  map[src] = url;
  fs.writeFileSync(file, JSON.stringify(map, null, 2));
}
const queue = [...images];
let completed = 0;
await Promise.all(
  Array.from({ length: 3 }, async () => {
    for (;;) {
      const src = queue.shift();
      if (!src) return;
      await upload(src);
      completed++;
      if (completed % 10 === 0)
        console.log(`Media prepared: ${completed}/${images.size}`);
    }
  }),
);
const remote = JSON.parse(
  JSON.stringify(data, (_key, value) =>
    typeof value === "string" && map[value] ? map[value] : value,
  ),
);
if (!validDemo(remote)) throw new Error("Connected seed validation failed.");
await service("/rest/v1/md_settings?on_conflict=id", {
  method: "POST",
  headers: { Prefer: "resolution=ignore-duplicates" },
  body: JSON.stringify({ id: true, value: defaultSettings, revision: 1 }),
});
const snapshot = await service("/rest/v1/rpc/md_snapshot", {
  method: "POST",
  body: JSON.stringify({ include_private: true }),
});
await service("/rest/v1/rpc/md_save_state", {
  method: "POST",
  body: JSON.stringify({ input: remote, expected_revision: snapshot.revision }),
});
console.log(
  `Seeded ${remote.catalogue.categories.length} categories and ${remote.catalogue.products.length} products with ${images.size} optimized Cloudinary images. Stock starts at zero; no demo orders were imported.`,
);
