import { readFileSync } from "node:fs";
import { base, management } from "./lib/project-api.mjs";

if (
  process.env.NEXT_PUBLIC_SUPABASE_URL !== base ||
  !process.env.SUPABASE_ACCESS_TOKEN
)
  throw new Error(
    "Select the linked MarvDeluxe database and set its management token.",
  );

const [state] = await management(`select
  exists(select 1 from public.md_migrations where name='international_delivery') as migrated,
  (select value->'internationalShipping'->>'version' from public.md_settings where id) as version`);
if (!state.migrated)
  throw new Error("Apply the international delivery migration first.");

const rates = JSON.parse(
  readFileSync(
    new URL("../src/data/international-postage.json", import.meta.url),
    "utf8",
  ),
);
if (state.version && state.version !== rates.version)
  throw new Error(
    "Review updated carrier rates and existing country settings before replacing them.",
  );

const source = JSON.stringify(rates).replaceAll("'", "''");
await management(
  `update public.md_settings
  set value = jsonb_set(value, '{internationalShipping}', '${source}'::jsonb), revision = revision + 1
  where id and not value ? 'internationalShipping'`,
  false,
);
const [installed] = await management(`select
  value->'internationalShipping'->>'version' as version,
  (select count(*)::int from jsonb_object_keys(value->'internationalShipping'->'countries')) as destinations
  from public.md_settings where id`);
if (
  installed?.version !== rates.version ||
  installed.destinations !== Object.keys(rates.countries).length
)
  throw new Error("International postage installation could not be verified.");
console.log(installed);
