import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import ts from "typescript";
const require = createRequire(import.meta.url),
  cache = new Map();
function load(file) {
  file = path.resolve(file);
  if (cache.has(file)) return cache.get(file);
  let source = ts.transpileModule(fs.readFileSync(file, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;
  source = source.replace(/from\s+["']([^"']+)["']/g, (match, specifier) => {
    let url;
    if (specifier.endsWith(".json")) {
      const json = JSON.parse(
        fs.readFileSync(path.resolve(path.dirname(file), specifier), "utf8"),
      );
      url = `data:text/javascript;base64,${Buffer.from(`export default ${JSON.stringify(json)}`).toString("base64")}`;
    } else if (specifier.startsWith("@/") || specifier.startsWith(".")) {
      const target = specifier.startsWith("@/")
        ? path.resolve("src", specifier.slice(2))
        : path.resolve(path.dirname(file), specifier);
      url = load(`${target}.ts`);
    } else url = pathToFileURL(require.resolve(specifier)).href;
    return `from ${JSON.stringify(url)}`;
  });
  const url = `data:text/javascript;base64,${Buffer.from(source).toString("base64")}`;
  cache.set(file, url);
  return url;
}
const {
  seedData,
  unitPrice,
  generateCombinations,
  reconcile,
  totals,
  cartDetails,
} = await import(load("src/lib/commerce.ts"));
const { useCommerce, validDemo, storefrontCatalogue } = await import(
  load("src/lib/demo-store.ts")
);
const memory = new Map();
globalThis.localStorage = {
  getItem: (key) => memory.get(key) ?? null,
  setItem: (key, value) => memory.set(key, value),
};
const data = seedData();
assert.ok(validDemo(data));
const p = data.catalogue.products.find((p) => p.slug === "red-tracksuit");
const v = p.combinations[0];
const attributes = [
  { id: "colour", name: "Colour", values: ["Red", "Green"] },
  { id: "size", name: "Size", values: ["Small", "Medium", "Large"] },
];
let combinations = generateCombinations(attributes, []).filter(
  (v) => v.values.colour === "Red" || v.values.size === "Large",
);
combinations = combinations.map((v, i) => ({ ...v, stock: i + 3 }));
assert.equal(combinations.length, 4);
assert.deepEqual(
  combinations
    .filter((v) => v.values.colour === "Green")
    .map((v) => v.values.size),
  ["Large"],
);
const regenerated = generateCombinations(attributes, combinations);
for (const v of combinations) {
  assert.equal(regenerated.find((x) => x.id === v.id)?.stock, v.stock);
}
const { addColour, addSize, loadProductPhotos, prepareProduct, variantGroups } =
  await import(load("src/lib/product-variants.ts"));
const editable = loadProductPhotos(p);
const originalVariant = editable.combinations[0];
const newColour = addColour(editable, "Forest green");
const sizedColour = addSize(newColour, "Forest green", ["Large"], true);
const prepared = prepareProduct(sizedColour);
assert.ok(prepared);
assert.deepEqual(
  variantGroups(prepared)
    .find((group) => group.name === "Forest green")
    .variants.map((variant) => [variant.values.size, variant.stock]),
  [["Large", 0]],
);
const existingVariant = prepared.combinations.find(
  (variant) => variant.id === originalVariant.id,
);
assert.equal(existingVariant.sku, originalVariant.sku);
assert.equal(existingVariant.stock, originalVariant.stock);
assert.equal(prepared.price, p.price);
assert.ok(
  validDemo({
    ...data,
    catalogue: {
      ...data.catalogue,
      products: data.catalogue.products.map((product) =>
        product.slug === p.slug ? prepared : product,
      ),
    },
  }),
);
const newProduct = {
  ...p,
  slug: "single-photo",
  attributes: [],
  options: [],
  image: "",
  gallery: [],
  combinations: [
    { ...v, values: {}, gallery: [], stock: 0, optionId: undefined },
  ],
};
assert.equal(prepareProduct(newProduct), undefined);
const oneColour = addColour(newProduct, "Red");
oneColour.combinations[0].gallery = [p.image];
assert.equal(prepareProduct(oneColour).image, p.image);
assert.deepEqual(prepareProduct(oneColour).gallery, [p.image]);
const category = {
  id: "a",
  name: "Category",
  kind: "percent",
  value: 20,
  target: "category",
  category: p.category,
  products: [],
  enabled: true,
};
const storewide = {
  ...category,
  id: "storewide",
  name: "Storewide",
  target: "all",
  value: 10,
  category: "",
};
assert.ok(validDemo({ ...data, discounts: [storewide] }));
assert.equal(unitPrice({ ...p, price: 5000 }, [storewide]), 4500);
assert.equal(
  unitPrice({ ...p, price: 5000, concept: true }, [storewide]),
  5000,
);
const product = {
  ...category,
  id: "b",
  name: "Product",
  target: "products",
  products: [p.slug],
  kind: "fixed",
  value: 3000,
};
assert.equal(unitPrice({ ...p, price: 10000 }, [category, product]), 7000);
assert.equal(
  unitPrice({ ...p, price: 999 }, [{ ...category, value: 33 }]),
  669,
);
assert.equal(unitPrice(p, [{ ...product, value: 999999 }]), 0);
assert.equal(unitPrice({ ...p, price: 50 }, [{ ...category, value: 55 }]), 23);
assert.equal(
  unitPrice({ ...p, price: 100 }, [{ ...category, value: 42.5 }]),
  58,
);
assert.equal(
  unitPrice({ ...p, price: 10000 }, [{ ...category, enabled: false }]),
  10000,
);
const invalid = structuredClone(data);
invalid.catalogue.products[0].combinations[0].stock = -1;
assert.equal(validDemo(invalid), false);
const duplicate = structuredClone(data);
duplicate.catalogue.products[0].combinations.push(
  structuredClone(duplicate.catalogue.products[0].combinations[0]),
);
assert.equal(validDemo(duplicate), false);
const api = useCommerce.getState();
assert.ok(api.commit(data));
api.setQuantity(p.slug, v.id, 3);
assert.equal(useCommerce.getState().data.cart[0].quantity, 3);
api.setQuantity(p.slug, v.id, 999);
assert.equal(useCommerce.getState().data.cart[0].quantity, v.stock);
api.setQuantity(p.slug, v.id, 0);
assert.equal(useCommerce.getState().data.cart.length, 0);
api.setQuantity(p.slug, v.id, 3);
const before = structuredClone(useCommerce.getState().data);
before.catalogue.products
  .find((x) => x.slug === p.slug)
  .combinations.find((x) => x.id === v.id).stock = 1;
assert.ok(api.commit(before));
assert.equal(useCommerce.getState().data.cart[0].quantity, 1);
assert.match(useCommerce.getState().notice, /updated/);
const disabled = structuredClone(useCommerce.getState().data);
disabled.catalogue.products
  .find((x) => x.slug === p.slug)
  .combinations.find((x) => x.id === v.id).enabled = false;
assert.equal(reconcile(disabled).cart.length, 0);
assert.ok(api.commit(data));
api.setQuantity(p.slug, v.id, 2);
const oldStock = useCommerce
  .getState()
  .data.catalogue.products.find((x) => x.slug === p.slug)
  .combinations.find((x) => x.id === v.id).stock;
const summary = totals(useCommerce.getState().data);
const address = {
  name: "Test Person",
  email: "test@example.com",
  address: "Test Road",
  city: "London",
  postcode: "SW1A 1AA",
  country: "United Kingdom",
};
const id = api.placeOrder(address);
assert.ok(id);
assert.equal(useCommerce.getState().data.cart.length, 0);
assert.equal(useCommerce.getState().data.orders[0].total, summary.total);
assert.equal(
  useCommerce
    .getState()
    .data.catalogue.products.find((x) => x.slug === p.slug)
    .combinations.find((x) => x.id === v.id).stock,
  oldStock - 2,
);
assert.equal(
  api.placeOrder(address),
  null,
  "second submission cannot create a second order",
);
const snapshot = JSON.stringify(useCommerce.getState().data.orders[0]);
const changed = structuredClone(useCommerce.getState().data);
changed.catalogue.products.find((x) => x.slug === p.slug).name =
  "Changed product";
api.commit(changed);
assert.equal(
  JSON.stringify(useCommerce.getState().data.orders[0]),
  snapshot,
  "order lines are immutable snapshots",
);
api.orderStatus(id, "Cancelled");
assert.equal(
  useCommerce
    .getState()
    .data.catalogue.products.find((x) => x.slug === p.slug)
    .combinations.find((x) => x.id === v.id).stock,
  oldStock,
);
api.orderStatus(id, "Cancelled");
api.orderStatus(id, "Processing");
assert.equal(
  useCommerce.getState().data.orders.find((o) => o.id === id).status,
  "Cancelled",
);
assert.equal(
  useCommerce
    .getState()
    .data.catalogue.products.find((x) => x.slug === p.slug)
    .combinations.find((x) => x.id === v.id).stock,
  oldStock,
);
const projected = storefrontCatalogue(
  { ...data, discounts: [category, product] },
  {},
);
const card = projected.products.find((x) => x.slug === p.slug);
const productPrice = unitPrice(p, [category, product]);
assert.equal(card.salePrice, productPrice);
assert.ok(
  card.options.every(
    (option) => option.price === p.price && option.salePrice === productPrice,
  ),
);
const variants = p.combinations
  .filter((variant) => variant.enabled && variant.stock > 0)
  .slice(0, 2);
const lines = cartDetails({
  ...data,
  discounts: [category, product],
  cart: variants.map((variant) => ({
    productId: p.slug,
    variantId: variant.id,
    quantity: 1,
  })),
});
assert.equal(lines.length, 2);
assert.ok(
  lines.every(
    (line) => line.price === productPrice && line.original === p.price,
  ),
);
const previous = useCommerce.getState().data;
globalThis.localStorage.setItem = () => {
  throw new Error("Quota");
};
assert.equal(api.commit(seedData()), false);
assert.equal(useCommerce.getState().data, previous);
assert.match(useCommerce.getState().error, /could not be saved/);
console.log(
  "Commerce checks passed: variation generation, irregular stock, pricing, cart reconciliation, order snapshots, duplicate submission, cancellation, and persistence failure.",
);
