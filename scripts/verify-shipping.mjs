import assert from "node:assert/strict";
import {
  defaultShipping,
  profileFor,
  quoteDelivery,
  validShipping,
} from "../src/lib/shipping.ts";

const policy = structuredClone(defaultShipping);
assert.equal(Object.keys(policy.products).length, 25);
assert.equal(new Set(Object.values(policy.products)).size, 7);
assert.ok(validShipping(policy));
const names = [
  "chain-flap-bag",
  "horseshoe-chain-bag",
  "ivory-top-handle",
  "red-tracksuit",
  "tan-tote",
  "stanley-handled-tumbler",
  "printed-screw-top-sports-bottle",
  "lavender-backpack",
];
const [
  compact,
  compactOther,
  structured,
  coOrd,
  tote,
  tumbler,
  bottle,
  backpack,
] = names;
const bag = (productId, quantity = 1, variantId = "default") => ({
  productId,
  quantity,
  variantId,
});
assert.deepEqual(quoteDelivery(policy, [bag(compact)], false), {
  kind: "manual",
});

const measurements = {
  "compact-bag": [[240, 150, 65], 350],
  "structured-bag": [[270, 180, 110], 550],
  "large-bag": [[410, 280, 135], 780],
  backpack: [[370, 250, 130], 560],
  bottle: [[230, 85, 85], 330],
  tumbler: [[270, 140, 135], 490],
  clothing: [[285, 220, 23], 430],
};
for (const item of policy.profiles)
  [item.dimensions, item.grams] = measurements[item.id];
policy.enabled = true;
assert.ok(validShipping(policy));

let count = 0;
function expect(basket, band, price, free = false) {
  const result = quoteDelivery(policy, basket, free);
  if (!band) assert.deepEqual(result, { kind: "manual" });
  else {
    assert.equal(result.kind, "parcel");
    assert.equal(result.band, band);
    assert.equal(result.price, price);
  }
  count++;
}

for (const slug of Object.keys(policy.products))
  expect(
    [bag(slug)],
    slug === coOrd ? "large-letter" : "small-parcel",
    slug === coOrd ? 290 : 375,
  );
expect([bag(compact, 2)], "small-parcel", 375);
expect([bag(compact), bag(compact, 1, "pink")], "small-parcel", 375);
expect([bag(compact), bag(compactOther)], "small-parcel", 375);
expect([bag(compact, 3)], "medium-2kg", 570);
expect([bag(structured, 2)], "medium-2kg", 570);
expect(
  [bag(structured), bag(structured, 1, "pink"), bag(structured, 1, "red")],
  "medium-2kg",
  570,
);
expect([bag(structured, 3)], "medium-2kg", 0, true);
expect([bag(structured, 4)], "medium-10kg", 755);
expect([bag(tote), bag(tumbler)], "medium-2kg", 570);
expect([bag(tumbler), bag(tote)], "medium-2kg", 570);
expect([bag(tote), bag(coOrd)], "medium-2kg", 570);
expect([bag(structured), bag(coOrd)], "small-parcel", 375);
expect([bag(bottle, 2)], "small-parcel", 375);
expect([bag(backpack, 2)], "medium-2kg", 570);
expect([bag(tumbler, 2)], "medium-2kg", 570);
expect([bag(compact, 99)], "multiple", 8305);
expect([bag(compact, 99), bag(compact, 99, "extra")], null);
const splitBasket = [bag(tote, 2), bag(tote, 2, "navy"), bag(backpack)];
const split = quoteDelivery(policy, splitBasket, false);
assert.equal(split.band, "multiple");
assert.equal(split.parcels.length, 2);
assert.equal(
  split.price,
  split.parcels.reduce(
    (fee, parcel) =>
      fee + policy.bands.find((band) => band.id === parcel.band).price,
    0,
  ),
);
assert.equal(
  split.parcels
    .flatMap((parcel) => parcel.items)
    .reduce((quantity, item) => quantity + item.quantity, 0),
  5,
);
assert.deepEqual(quoteDelivery(policy, splitBasket, true), {
  ...split,
  price: 0,
});
expect([bag(compact, 0)], null);
expect([bag(compact, 1.5)], null);
expect([bag("new-product")], null);
expect([bag("new-product")], null, 0, true);
expect([], null);

const bottleProfile = policy.profiles.find((item) => item.id === "bottle");
bottleProfile.grams = 1850;
expect([bag(bottle)], "small-parcel", 375);
bottleProfile.grams++;
expect([bag(bottle)], "medium-10kg", 755); // Small and Medium use different wrapping weights.
bottleProfile.grams = 9700;
expect([bag(bottle)], "medium-10kg", 755);
bottleProfile.grams++;
expect([bag(bottle)], "medium-20kg", 1225);
bottleProfile.grams = 19701;
expect([bag(bottle)], null);
bottleProfile.grams = 330;

const clothing = policy.profiles.find((item) => item.id === "clothing");
clothing.dimensions[2] = 24;
expect([bag(coOrd)], "small-parcel", 375);
clothing.dimensions[2] = 23;
clothing.grams = 970;
expect([bag(coOrd)], "large-letter", 290);
clothing.grams++;
expect([bag(coOrd)], "small-parcel", 375);
clothing.grams = 430;

policy.products["new-product"] = "bottle";
expect([bag("new-product")], "small-parcel", 375);
policy.variants["new-product"] = { oversized: "large-bag" };
assert.equal(profileFor(policy, "new-product", "oversized"), "large-bag");
expect([bag("new-product", 2, "oversized")], "medium-2kg", 570);
expect([bag("new-product", 2, "standard")], "small-parcel", 375);
policy.bands[1].price = 399;
expect([bag(bottle)], "small-parcel", 399);
assert.ok(validShipping(policy));
policy.products["invalid"] = "missing";
assert.ok(!validShipping(policy));
const partial = structuredClone(defaultShipping);
partial.profiles[0].dimensions = [10, 20, 30];
assert.ok(!validShipping(partial));
console.log(
  `Passed ${count} packing cases plus all catalogue mappings and policy validation.`,
);

delete policy.products.invalid;
const catalogue = Object.keys(defaultShipping.products);
let combinations = 0;
for (let first = 0; first < catalogue.length; first++) {
  for (let second = first; second < catalogue.length; second++) {
    for (let third = second; third < catalogue.length; third++) {
      const lines = [first, second, third].map((index, variation) =>
        bag(catalogue[index], 1, `colour-${variation}`),
      );
      const quote = quoteDelivery(policy, lines, false);
      assert.deepEqual(
        quoteDelivery(policy, [...lines].reverse(), false),
        quote,
      );
      const grouped = [...new Set(lines.map((line) => line.productId))].map(
        (product) =>
          bag(
            product,
            lines.filter((line) => line.productId === product).length,
          ),
      );
      const groupedQuote = quoteDelivery(policy, grouped, false);
      assert.equal(groupedQuote.kind, quote.kind);
      assert.equal(groupedQuote.price, quote.price);
      assert.deepEqual(
        groupedQuote.parcels?.map((parcel) => parcel.band),
        quote.parcels?.map((parcel) => parcel.band),
      );
      const free = quoteDelivery(policy, lines, true);
      assert.deepEqual(
        free,
        quote.kind === "parcel" ? { ...quote, price: 0 } : quote,
      );
      combinations++;
    }
  }
}
console.log(
  `Passed ${combinations} three-item combinations for basket order, split variants, and free delivery.`,
);
