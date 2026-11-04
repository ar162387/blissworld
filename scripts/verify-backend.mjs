import { readFileSync } from "node:fs";
import { management } from "./lib/project-api.mjs";
if (!process.env.SUPABASE_ACCESS_TOKEN)
  throw new Error("Set the project management token in .env.local.");
const results = await management(
  readFileSync(new URL("./verify-database.sql", import.meta.url), "utf8"),
  false,
);
for (const row of results) if (row.verification) console.log(row.verification);
