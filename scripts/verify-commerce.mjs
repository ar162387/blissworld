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
  productPricing,
  productDiscountId,
  generateCombinations,
  reconcile,
  totals,
  cartDetails,
  isDeliveryPhone,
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
const pricedProduct = { ...p, price: 10000 };
const individual = { ...product, id: productDiscountId(p.slug), value: 2000 };
const collective = { ...category, value: 20 };
assert.deepEqual(productPricing(pricedProduct, [individual, collective]), {
  original: 10000,
  current: 8000,
  discountLabel: "Individual + collective",
});
assert.equal(
  productPricing(pricedProduct, [collective, { ...individual, value: 2500 }])
    .discountLabel,
  "Individual discount",
);
assert.equal(
  productPricing(pricedProduct, [individual, { ...collective, value: 25 }])
    .discountLabel,
  "Collective discount",
);
assert.equal(
  productPricing(pricedProduct, [{ ...individual, enabled: false }])
    .discountLabel,
  undefined,
);
assert.equal(
  productPricing({ ...p, price: 1 }, [{ ...collective, value: 1 }])
    .discountLabel,
  undefined,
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

const { defaultShipping } = await import(load("src/lib/shipping.ts"));
const shipping = structuredClone(defaultShipping);
shipping.enabled = true;
const coOrdProfile = shipping.profiles.find(profile => profile.id === "clothing");
Object.assign(coOrdProfile, { dimensions: [290, 220, 23], grams: 590 });
const apiData = seedData();
const apiProduct = apiData.catalogue.products.find(product => product.slug === "red-tracksuit");
apiProduct.published = true;
apiProduct.price = 1000;
apiProduct.combinations[0].enabled = true;
apiProduct.combinations[0].stock = 12;
apiData.discounts = [];
apiData.settings = { ...apiData.settings, shipping };
const apiCart = [{ productId: apiProduct.slug, variantId: apiProduct.combinations[0].id, quantity: 1 }];
const apiQuote = totals({ ...apiData, cart: apiCart });
assert.equal(apiQuote.delivery, 290);
const checkoutPayloads = [];
const reservations = [];
let previousSession = null;
class ServiceError extends Error {}
const dependencies = {
  "@/server/supabase": {
    ServiceError, throttle: async () => {},
    rpc: async (name, payload) => name === "md_snapshot" ? { data: apiData } : reservations.push({ name, payload }),
  },
  "@/server/http": {
    json: (body, status = 200) => Response.json(body, { status }),
    readJSON: request => request.json(),
    sameOrigin: request => request.headers.get("origin") === "https://shop.test",
  },
  "@/server/stripe": {
    acceptsOrderRequests: () => false,
    stripeReady: () => true,
    stripeLive: () => false,
    validBag: basket => Array.isArray(basket) && basket.length > 0,
    stripeSource: "test",
    uuid: /^[0-9a-f-]{36}$/,
    stripeOrder: async () => previousSession,
    stripe: () => ({ checkout: { sessions: {
      create: async (payload, options) => {
        checkoutPayloads.push({ payload, options });
        return { id: "cs_test_fixture", status: "open", livemode: false, url: "https://checkout.stripe.com/test",
          amount_total: payload.line_items.reduce((sum, line) => sum + line.quantity * line.price_data.unit_amount, 0) +
            payload.shipping_options[0].shipping_rate_data.fixed_amount.amount };
      },
      retrieve: async () => ({ status: "open", url: "https://checkout.stripe.com/existing" }),
    } } }),
  },
  "@/lib/commerce": { isDeliveryPhone, totals },
  "@/lib/international-shipping": { shippingCountry: input => input },
};
const routeBytes = ts.transpileModule(fs.readFileSync("src/app/api/orders/route.ts", "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
const route = {};
new Function("require", "exports", routeBytes)(id => dependencies[id], route);
const postCheckout = (overrides = {}, origin = "https://shop.test") =>
  route.POST(new Request("https://shop.test/api/orders", {
    method: "POST",
    headers: { origin },
    body: JSON.stringify({
      requestId: "12345678-1234-1234-1234-123456789abc", created: Math.floor(Date.now() / 1000),
      cart: apiCart, total: apiQuote.total, deliveryBand: "large-letter", ...overrides,
    }),
  }));
assert.equal((await postCheckout()).status, 200);
assert.equal(checkoutPayloads[0].payload.branding_settings.display_name, "MarvDeluxe");
assert.deepEqual(checkoutPayloads[0].payload.phone_number_collection, { enabled: true });
assert.deepEqual(checkoutPayloads[0].payload.shipping_address_collection.allowed_countries, ["GB"]);
assert.equal(checkoutPayloads[0].payload.shipping_options[0].shipping_rate_data.fixed_amount.amount, 290);
assert.equal(reservations[0].name, "md_reserve_shipped_checkout");
assert.equal(reservations[0].payload.amount, apiQuote.total);
assert.equal(reservations[0].payload.shipping_quote.band, "large-letter");
assert.equal((await postCheckout({ deliveryBand: "small-parcel" })).status, 409);
assert.equal((await postCheckout({ total: 1000 })).status, 409);
assert.equal((await postCheckout({}, "https://elsewhere.test")).status, 403);
previousSession = { payment_status: "pending", stripe_session_id: "cs_test_fixture" };
assert.deepEqual(await (await postCheckout()).json(), { url: "https://checkout.stripe.com/existing" });
previousSession = null;
coOrdProfile.dimensions = null;
coOrdProfile.grams = null;
assert.equal((await postCheckout()).status, 409);
assert.equal(checkoutPayloads.length, 1);
assert.equal(reservations.length, 1);
shipping.enabled = false;
assert.equal((await postCheckout({ deliveryBand: undefined, total: 1495 })).status, 200);
assert.equal(reservations[1].name, "md_reserve_checkout");
console.log("Checkout API checks passed: exact Stripe amount, UK coverage, stale quotes, manual quotes, retry, and rollout fallback.");

coOrdProfile.dimensions = [445, 330, 150];
coOrdProfile.grams = 1400;
coOrdProfile.largeLetter = false;
shipping.enabled = true;
const splitCart = [{ ...apiCart[0], quantity: 5 }];
const splitQuote = totals({ ...apiData, cart: splitCart });
assert.equal(splitQuote.deliveryQuote.band, "multiple");
assert.equal((await postCheckout({
  cart: splitCart, total: splitQuote.total, deliveryBand: "multiple",
})).status, 409);
assert.equal((await postCheckout({
  cart: splitCart, total: splitQuote.total, deliveryBand: "multiple",
  parcelCount: splitQuote.deliveryQuote.parcels.length,
})).status, 200);
const splitOptions = checkoutPayloads.at(-1).payload.shipping_options[0].shipping_rate_data;
assert.equal(splitOptions.fixed_amount.amount, splitQuote.delivery);
assert.match(splitOptions.display_name, /parcels/);
assert.deepEqual(reservations.at(-1).payload.shipping_quote.parcels, splitQuote.deliveryQuote.parcels);
console.log("Checkout API checks passed for a split parcel plan, stale parcel count, and exact Stripe total.");

const international = JSON.parse(fs.readFileSync("src/data/international-postage.json", "utf8"));
const { countryName, internationalBands, shippingCountry, validInternationalRates } =
  await import(load("src/lib/international-shipping.ts"));
dependencies["@/lib/international-shipping"].shippingCountry = shippingCountry;
assert.ok(validInternationalRates(international));
assert.equal(Object.keys(international.countries).length, 240);
assert.equal(countryName("ZA"), "South Africa");
assert.equal(shippingCountry("ZZ", international), null);
assert.equal(shippingCountry("GB", international), "GB");
for (const country of ["AQ", "BV", "CU", "IR", "KP", "RU", "SY"]) {
  assert.equal(shippingCountry(country, international), null, country);
}
assert.deepEqual(internationalBands(international, "US"), []);
assert.equal(internationalBands(international, "DE").find(rate=>rate.id==="int-small-1000").price, 995);
assert.equal(internationalBands(international, "IE").find(rate=>rate.id==="int-small-1000").price, 880);
assert.equal(internationalBands(international, "CA").find(rate=>rate.id==="int-small-1000").price, 2027);
assert.equal(internationalBands(international, "ZA").find(rate=>rate.id==="int-small-1000").price, 2465);
assert.ok(internationalBands(international, "GM").every(rate=>rate.maxGrams<=10000));
const paused = structuredClone(international);
paused.countries.ZA.paused = true;
assert.deepEqual(internationalBands(paused, "ZA"), []);
assert.equal(shippingCountry("ZA", paused), null);

apiData.settings.internationalShipping = international;
coOrdProfile.dimensions = [300, 220, 65];
coOrdProfile.grams = 700;
apiProduct.price = 12000;
const UK = totals({...apiData,cart:apiCart}, "GB");
const germany = totals({...apiData,cart:apiCart}, "DE");
const southAfrica = totals({...apiData,cart:apiCart}, "ZA");
assert.equal(UK.delivery,0);
assert.equal(germany.delivery,995);
assert.equal(southAfrica.delivery,2465);
assert.equal(totals({...apiData,cart:apiCart}, "US").deliveryQuote.kind,"manual");
assert.equal((await postCheckout({country:"ZZ"})).status,400);
assert.equal((await postCheckout({country:"BV"})).status,400);
assert.equal((await postCheckout({country:"US"})).status,409);
assert.equal((await postCheckout({country:"DE",total:germany.total,deliveryBand:germany.deliveryQuote.band})).status,200);
assert.deepEqual(checkoutPayloads.at(-1).payload.shipping_address_collection.allowed_countries, ["DE"]);
assert.equal(checkoutPayloads.at(-1).payload.metadata.delivery_country,"DE");
assert.equal(reservations.at(-1).payload.shipping_quote.country,"DE");
assert.equal(checkoutPayloads.at(-1).payload.shipping_options[0].shipping_rate_data.fixed_amount.amount,995);
assert.equal((await postCheckout({country:"ZA",total:germany.total,deliveryBand:germany.deliveryQuote.band})).status,409);
dependencies["@/server/stripe"].stripe = () => ({ checkout: { sessions: {
  retrieve: async () => ({status:"open",url:"https://checkout.stripe.com/existing-de",metadata:{delivery_country:"DE"}}),
} } });
previousSession = { payment_status:"pending", stripe_session_id:"cs_test_germany" };
assert.equal((await postCheckout({country:"ZA"})).status,409);
assert.equal((await postCheckout({country:"DE"})).status,200);
console.log("International rates, UK-only free delivery, and Stripe destination locking passed.");

// A paid checkout keeps its delivery number, and a pre-rollout checkout can still settle.
const stripeExports = {};
const settlements = [];
const stripeBytes = ts.transpileModule(fs.readFileSync("src/server/stripe.ts", "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
new Function("require", "exports", stripeBytes)(id =>
  id === "./supabase" ? { rpc: async (name, payload) => settlements.push({ name, payload }) } : {},
  stripeExports,
);
const paidDeliverySession = {
  metadata: { source: stripeExports.stripeSource },
  livemode: stripeExports.stripeLive(),
  id: "cs_test_delivery",
  mode: "payment",
  currency: "gbp",
  status: "complete",
  payment_status: "paid",
  amount_total: 5900,
  payment_intent: "pi_test_delivery",
  customer_details: { email: "customer@example.test", phone: " +447700900123 " },
  collected_information: {
    shipping_details: { name: "Test Customer", address: { line1: "1 Example Road", country: "GB" } },
  },
};
await stripeExports.settleCheckout(paidDeliverySession);
assert.equal(settlements[0].name, "md_settle_checkout");
assert.equal(settlements[0].payload.delivery_details.phone, "+447700900123");
await stripeExports.settleCheckout({
  ...paidDeliverySession,
  customer_details: { ...paidDeliverySession.customer_details, phone: null },
});
assert.equal(settlements[1].payload.outcome, "paid");
assert.equal(Object.hasOwn(settlements[1].payload.delivery_details, "phone"), false);
assert.equal(isDeliveryPhone("+44 (0) 7700 900123"), true);
assert.equal(isDeliveryPhone("07700 900123"), true);
assert.equal(isDeliveryPhone("no number"), false);
console.log("Delivery phone checks passed: Stripe collection, settlement and older checkout compatibility.");
