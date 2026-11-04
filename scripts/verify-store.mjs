import assert from "node:assert/strict";
import fs from "node:fs";
import ts from "typescript";
function compile(path) {
  return ts.transpileModule(fs.readFileSync(path, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2020,
    },
  }).outputText;
}
function url(source) {
  return `data:text/javascript;base64,${Buffer.from(source).toString("base64")}`;
}
const pricingModule = await import(url(compile("src/data/pricing.ts")));
const dataURL = url(compile("src/data/catalogue.ts"));
const { initialStore, validateStore, findItem } = await import(
  url(
    compile("src/data/store.ts").replace(
      'import extracted from "./extracted-products.json";',
      `const extracted = ${fs.readFileSync("src/data/extracted-products.json", "utf8")};`
    ).replace(
      '"./catalogue"',
      JSON.stringify(dataURL),
    ),
  )
);
const { pricing, fromPounds, money } = pricingModule;
assert.deepEqual(pricing(6500, 5200), {
  current: 5200,
  original: 6500,
  onSale: true,
  saving: 1300,
  percent: 20,
});
assert.equal(pricing(7200, 6120).percent, 15);
assert.equal(pricing(6500).onSale, false);
assert.equal(pricing(6500, 6500).onSale, false);
assert.equal(pricing(6500, 7000).onSale, false);
assert.equal(pricing(6500, -1).onSale, false);
assert.equal(pricing(6500, 0).percent, 100);
assert.equal(pricing(0).percent, 0);
assert.equal(fromPounds("61.20"), 6120);
assert.equal(money(6120), "£61.20");
assert.ok(validateStore(initialStore));
assert.equal(initialStore.products.filter((p) => !p.concept).length, 13);
const signature = findItem(initialStore, "ivory-top-handle");
assert.equal(signature.options.length, 8);
assert.equal(signature.options.find((o) => o.name === "Silver grey").gallery.length, 4);
for (const p of initialStore.products) {
  assert.equal(new Set(p.options.map((o) => o.image)).size, p.options.length, `${p.slug}: each variant needs its own photograph`);
  for (const o of p.options) for (const src of o.gallery ?? []) assert.ok(fs.existsSync(`public${src}`));
}
assert.equal(findItem(initialStore, "cocoa-tracksuit").slug, "red-tracksuit");
for (const p of initialStore.products) {
  for (const o of p.options) {
    assert.ok(fs.existsSync(`public${o.image}`));
  }
}
const invalid = structuredClone(initialStore);
invalid.products[0].options[0].salePrice = 99999;
assert.equal(validateStore(invalid), false);
invalid.products[0].options[0].salePrice = 5200;
invalid.products[0].category = "missing";
assert.equal(validateStore(invalid), false);
const extended = structuredClone(initialStore);
extended.categories.push({
  ...extended.categories[0],
  id: "travel",
  name: "Travel",
});
extended.products.push({
  ...structuredClone(extended.products[0]),
  slug: "weekend-bag",
  category: "travel",
});
assert.ok(validateStore(extended));
const untrusted = structuredClone(initialStore);
untrusted.products[0].image = "javascript:alert(1)";
assert.equal(validateStore(untrusted), false);
for (const field of ["categories", "products"]) {
  const malformed = structuredClone(initialStore);
  malformed[field] = [null];
  assert.equal(validateStore(malformed), false);
}
const malformedOption = structuredClone(initialStore);
malformedOption.products[0].options = [null];
assert.equal(validateStore(malformedOption), false);
const aliasCollision = structuredClone(initialStore);
aliasCollision.products[0].options[0].id = aliasCollision.products[1].slug;
assert.equal(findItem(aliasCollision, aliasCollision.products[1].slug).slug, aliasCollision.products[1].slug);
if (process.argv.includes("--fixture"))
  fs.writeFileSync(
    "/tmp/blissworld-catalogue-baseline.json",
    JSON.stringify(initialStore, null, 2),
  );
console.log(
  "Pricing, rounding, grouped variants, category relationships, catalogue validation and image assets passed.",
);
