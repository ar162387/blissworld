import { initialStore, type StoreState, type StoreProduct } from "@/data/store";
import { quoteDelivery, type DeliveryParcel, type ShippingPolicy } from "./shipping";
import { internationalBands, type InternationalRates } from "./international-shipping";
import { storefrontMotto } from "./brand";
export type Combination = NonNullable<StoreProduct["combinations"]>[number];
export type Attribute = NonNullable<StoreProduct["attributes"]>[number];
export type Discount = {
  id: string;
  name: string;
  kind: "percent" | "fixed";
  value: number;
  target: "all" | "category" | "products";
  category: string;
  products: string[];
  enabled: boolean;
};
export type Settings = {
  name: string;
  description: string;
  lowStock: number;
  delivery: number;
  freeDelivery: number | null;
  shipping?: ShippingPolicy;
  internationalShipping?: InternationalRates;
};
export type CartLine = {
  productId: string;
  variantId: string;
  quantity: number;
};
export type OrderLine = CartLine & {
  name: string;
  attributes: string;
  sku: string;
  categoryId: string;
  categoryName: string;
  image: string;
  price: number;
  original: number;
};
export type Address = {
  name: string;
  email: string;
  phone?: string;
  address: string;
  city: string;
  region?: string;
  postcode: string;
  country: string;
};
export function isDeliveryPhone(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 32) return false;
  if (!/^\+?[0-9\s().-]+$/.test(value.trim())) return false;
  const digits = value.replace(/\D/g, "");
  return digits.length >= 7 && digits.length <= 15;
}

export type OrderRefund = {
  id: string;
  amount: number;
  status: "pending" | "requires_action" | "succeeded" | "failed" | "canceled";
};
export type Order = {
  id: string;
  created: string;
  status: "Processing" | "Shipped" | "Delivered" | "Cancelled";
  customer: Address;
  lines: OrderLine[];
  subtotal: number;
  delivery: number;
  total: number;
  deliveryService?: string | null;
  deliveryParcels?: DeliveryParcel[] | null;
  deliveryCountry?: string | null;
  sample: boolean;
  paymentStatus?: "unpaid" | "pending" | "paid" | "failed" | "refunded";
  paymentId?: string | null;
  paymentLive?: boolean | null;
  refunds?: OrderRefund[];
};
export type DemoData = {
  version: 2;
  catalogue: StoreState;
  discounts: Discount[];
  settings: Settings;
  cart: CartLine[];
  orders: Order[];
};
export const defaultSettings: Settings = {
  name: "MarvDeluxe",
  description: storefrontMotto,
  lowStock: 5,
  delivery: 495,
  freeDelivery: 10000,
};
export function migrateCatalogue(input: StoreState): StoreState {
  const store = structuredClone(input);
  for (const p of store.products) {
    if (p.combinations) continue;
    p.attributes = [
      { id: "colour", name: "Colour", values: p.options.map((o) => o.name) },
      { id: "size", name: "Size", values: p.sizes },
    ];
    p.combinations = p.options.flatMap((o, i) =>
      p.sizes.map((size, j) => ({
        id: `${o.id}--${j}`,
        values: { colour: o.name, size },
        sku: `MD-${p.slug.toUpperCase()}-${i + 1}-${j + 1}`,
        stock: p.concept ? 0 : [12, 8, 3, 0][(i + j) % 4],
        enabled: !p.concept,
        gallery: o.gallery?.length ? o.gallery : [o.image],
        optionId: o.id,
      })),
    );
  }
  return store;
}
export const label = (v: Combination) =>
  Object.entries(v.values)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, value]) => value)
    .join(" / ") || "Default";
export function discountTargets(discount: Discount, product: StoreProduct) {
  switch (discount.target) {
    case "all":
      return !product.concept;
    case "category":
      return discount.category === product.category;
    case "products":
      return discount.products.includes(product.slug);
  }
}
export function productDiscountId(slug: string) {
  return `product:${slug}`;
}

export function isIndividualDiscount(offer: Discount) {
  return (
    offer.target === "products" &&
    offer.products.length === 1 &&
    offer.id === productDiscountId(offer.products[0])
  );
}

export function productPricing(product: StoreProduct, discounts: Discount[]) {
  const original = product.price;
  let current = original;
  let individual = false;
  let collective = false;
  for (const offer of discounts) {
    if (!offer.enabled || !discountTargets(offer, product)) continue;
    const price = Math.max(
      0,
      offer.kind === "percent"
        ? // Integer arithmetic matches Postgres rounding at half-penny boundaries.
          Number(
            (BigInt(original) * BigInt(10000 - Math.round(offer.value * 100)) +
              BigInt(5000)) /
              BigInt(10000),
          )
        : original - offer.value,
    );
    if (price >= original || price > current) continue;
    if (price < current) {
      current = price;
      individual = false;
      collective = false;
    }
    if (isIndividualDiscount(offer)) individual = true;
    else collective = true;
  }
  const discountLabel =
    individual && collective
      ? "Individual + collective"
      : individual
        ? "Individual discount"
        : collective
          ? "Collective discount"
          : undefined;
  return { original, current, discountLabel };
}

export function unitPrice(product: StoreProduct, discounts: Discount[]) {
  return productPricing(product, discounts).current;
}
export function available(
  data: DemoData,
  productId: string,
  variantId: string,
) {
  const p = data.catalogue.products.find((p) => p.slug === productId);
  const v = p?.combinations?.find((v) => v.id === variantId);
  const c = data.catalogue.categories.find((c) => c.id === p?.category);
  return p &&
    v &&
    p.published &&
    !p.archived &&
    !p.concept &&
    c &&
    !c.archived &&
    v.enabled &&
    v.stock > 0
    ? { p, v }
    : null;
}
export function reconcile(data: DemoData) {
  const cart: CartLine[] = [];
  let changed = false;
  for (const line of data.cart) {
    const item = available(data, line.productId, line.variantId);
    const quantity = item ? Math.min(line.quantity, item.v.stock) : 0;
    if (quantity !== line.quantity) changed = true;
    if (quantity > 0) cart.push({ ...line, quantity });
  }
  return { cart, changed };
}
export function cartDetails(data: DemoData): OrderLine[] {
  return data.cart.flatMap((line) => {
    const item = available(data, line.productId, line.variantId);
    if (!item) return [];
    const { p, v } = item;
    return [
      {
        ...line,
        name: p.name,
        attributes: label(v),
        sku: v.sku,
        categoryId: p.category,
        categoryName:
          data.catalogue.categories.find((c) => c.id === p.category)?.name ??
          "",
        image: v.gallery[0] ?? p.image,
        price: unitPrice(p, data.discounts),
        original: p.price,
      },
    ];
  });
}
export function totals(data: DemoData, country = "GB") {
  const lines = cartDetails(data);
  const subtotal = lines.reduce((n, l) => n + l.price * l.quantity, 0);
  const free = country === "GB" && data.settings.freeDelivery !== null && subtotal >= data.settings.freeDelivery;
  const shipping = data.settings.shipping;
  const international = data.settings.internationalShipping;
  const bands = country !== "GB" && international ? internationalBands(international, country) : [];
  const deliveryQuote = !lines.length ? undefined
    : country !== "GB" ? (shipping?.enabled && bands.length ? quoteDelivery({ ...shipping, bands }, lines, false) : { kind: "manual" as const })
    : shipping?.enabled ? quoteDelivery(shipping, lines, free) : undefined;
  const delivery = deliveryQuote?.kind === "parcel" ? deliveryQuote.price
    : deliveryQuote?.kind === "manual" || !lines.length || free ? 0
    : data.settings.delivery;
  return {
    lines,
    subtotal,
    delivery,
    deliveryQuote,
    total: subtotal + delivery,
    savings: lines.reduce((n, l) => n + (l.original - l.price) * l.quantity, 0),
  };
}
export function seedData(): DemoData {
  const catalogue = migrateCatalogue(initialStore);
  const data: DemoData = {
    version: 2,
    catalogue,
    discounts: [],
    settings: { ...defaultSettings },
    cart: [],
    orders: [],
  };
  const products = catalogue.products.filter(
    (p) => !p.concept && p.combinations?.length,
  );
  for (let i = 0; i < 18; i++) {
    const p = products[i % products.length],
      v = p.combinations![0];
    const price = p.price;
    const quantity = (i % 3) + 1;
    const created = new Date();
    created.setDate(created.getDate() - i * 2);
    data.orders.push({
      id: `SAMPLE-${1001 + i}`,
      created: created.toISOString(),
      status: i < 3 ? "Processing" : i < 6 ? "Shipped" : "Delivered",
      customer: {
        name: ["Olivia Bennett", "Amelia Wilson", "Sophie Taylor"][i % 3],
        email: "demo@example.com",
        address: "Sample address",
        city: "London",
        postcode: "SW1A 1AA",
        country: "United Kingdom",
      },
      lines: [
        {
          productId: p.slug,
          variantId: v.id,
          quantity,
          name: p.name,
          attributes: label(v),
          sku: v.sku,
          categoryId: p.category,
          categoryName: catalogue.categories.find((c) => c.id === p.category)!
            .name,
          image: v.gallery[0],
          price,
          original: p.price,
        },
      ],
      subtotal: price * quantity,
      delivery: 495,
      total: price * quantity + 495,
      sample: true,
    });
  }
  return data;
}
export function generateCombinations(
  attributes: Attribute[],
  existing: Combination[],
): Combination[] {
  let rows: Record<string, string>[] = [{}];
  for (const a of attributes)
    rows = rows.flatMap((row) =>
      a.values.map((value) => ({ ...row, [a.id]: value })),
    );
  return rows.map(
    (values) =>
      existing.find(
        (v) =>
          Object.keys(values).length === Object.keys(v.values).length &&
          Object.entries(values).every(
            ([key, value]) => v.values[key] === value,
          ),
      ) ?? {
        id: crypto.randomUUID(),
        values,
        sku: `MD-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
        stock: 0,
        enabled: true,
        gallery: [],
      },
  );
}
