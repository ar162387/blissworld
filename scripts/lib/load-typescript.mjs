import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import ts from "typescript";
const require = createRequire(import.meta.url),
  cache = new Map();
export function moduleUrl(file) {
  file = path.resolve(file);
  if (cache.has(file)) return cache.get(file);
  let source = ts.transpileModule(fs.readFileSync(file, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;
  source = source.replace(/from\s+["']([^"']+)["']/g, (_match, specifier) => {
    let url;
    if (specifier.endsWith(".json"))
      url = `data:text/javascript;base64,${Buffer.from("export default " + fs.readFileSync(path.resolve(path.dirname(file), specifier), "utf8")).toString("base64")}`;
    else if (specifier.startsWith("@/") || specifier.startsWith("."))
      url = moduleUrl(
        (specifier.startsWith("@/")
          ? path.resolve("src", specifier.slice(2))
          : path.resolve(path.dirname(file), specifier)) + ".ts",
      );
    else url = pathToFileURL(require.resolve(specifier)).href;
    return `from ${JSON.stringify(url)}`;
  });
  const url = `data:text/javascript;base64,${Buffer.from(source).toString("base64")}`;
  cache.set(file, url);
  return url;
}
