import extracted from "./extracted-products.json";
import { categories, products, type Category, type Product } from "./catalogue";
export type StoreCategory = Omit<Category, "id"> & {
  id: string;
  archived?: boolean;
};
export type ProductOption = {
  id: string;
  name: string;
  image: string;
  price: number;
  salePrice?: number;
  gallery?: string[];
};
export type StoreProduct = Omit<Product, "category" | "variants"> & {
  category: string;
  price: number;
  salePrice?: number;
  sizes: string[];
  options: ProductOption[];
  published: boolean;
  pricingConfirmed: boolean;
  archived?: boolean;
  attributes?: { id: string; name: string; values: string[] }[];
  combinations?: {
    id: string;
    values: Record<string, string>;
    sku: string;
    stock: number;
    enabled: boolean;
    gallery: string[];
    optionId?: string;
  }[];
};
export type StoreState = {
  version: 1;
  currency: "GBP";
  categories: StoreCategory[];
  products: StoreProduct[];
};
const groups = [
  ["ivory-top-handle", "rose-top-handle"],
  ["burgundy-shoulder", "teal-shoulder", "ivory-shoulder"],
  ["tan-tote", "navy-tote"],
  ["red-tracksuit", "grey-tracksuit", "cocoa-tracksuit"],
  ["lavender-backpack", "pink-backpack"],
];
const names: Record<string, string> = {
  "ivory-top-handle": "The Signature Top Handle",
  "burgundy-shoulder": "The Crescent Shoulder Bag",
  "tan-tote": "The Everyday Tote",
  "red-tracksuit": "The Everyday Co-ord",
  "lavender-backpack": "The Adventure School Bag",
};
const descriptions: Record<string, string> = {
  "ivory-top-handle":
    "A structured top-handle silhouette with a statement gold-tone clasp. Choose your favourite shade for everyday plans and special moments.",
  "burgundy-shoulder":
    "A curved shoulder-bag silhouette with a decorative gold-tone clasp. Discover an expressive palette of burgundy, teal and ivory.",
  "tan-tote":
    "An easygoing tote silhouette with long handles and a decorative front accent. Find your everyday companion in tan or navy.",
  "red-tracksuit":
    "A coordinated jacket and trouser look with contrasting button details. Discover the colour that suits your everyday rhythm.",
  "lavender-backpack":
    "A playful school backpack with a character-themed front pocket. Choose lavender or pink for their next adventure.",
};
const prices: Record<string, [number, number?]> = {
  "ivory-top-handle": [6500, 5200],
  "rose-top-handle": [6500, 5200],
  "black-top-handle": [5900],
  "burgundy-shoulder": [5500, 4400],
  "teal-shoulder": [5500, 4400],
  "ivory-shoulder": [5500, 4400],
  "tan-tote": [7200, 6120],
  "navy-tote": [7200, 6120],
  "teal-handbag": [6800],
  "red-tracksuit": [8500, 6800],
  "grey-tracksuit": [8500, 6800],
  "cocoa-tracksuit": [8900, 7120],
  "lavender-backpack": [3500, 2800],
  "pink-backpack": [3500, 2800],
  "dino-backpack": [2900],
};
const childIds = new Set(groups.flatMap((g) => g.slice(1)));
const baseStore: StoreState = {
  version: 1,
  currency: "GBP",
  categories,
  products: products
    .filter((p) => !childIds.has(p.slug))
    .map((p) => {
      const group = groups.find((g) => g[0] === p.slug) ?? [p.slug];
      const [price, salePrice] = prices[p.slug] ?? [0];
      return {
        ...p,
        name: names[p.slug] ?? p.name,
        description: descriptions[p.slug] ?? p.description,
        price,
        salePrice,
        sizes:
          p.category === "tracksuits" ? ["S", "M", "L", "XL"] : ["One size"],
        published: true,
        pricingConfirmed: false,
        options: group.map((id) => {
          const item = products.find((x) => x.slug === id)!;
          const [price, salePrice] = prices[id] ?? [0];
          return { id, name: item.colour, image: item.image, price, salePrice };
        }),
      };
    }),
};
// Add only photographed options; retain existing prices, copy and publication choices.
export function enrichPhotographedProducts(store: StoreState): StoreState {
  const result = structuredClone(store);
  for (const family of extracted) {
    let p = result.products.find((p) => p.slug === family.slug);
    if (!p) {
      const first = family.options[0];
      p = {
        slug: family.slug,
        name: family.name,
        category: family.category,
        description: `Explore ${family.name.toLowerCase()} in the photographed colours. Dimensions and material composition are available on enquiry.`,
        image: first.image,
        gallery: [first.image],
        provenance: "supplied",
        concept: false,
        colour: first.name,
        price: 0,
        sizes: ["One size"],
        options: [],
        published: true,
        pricingConfirmed: false,
      };
      result.products.push(p);
    }
    // Preserve legacy variant URLs while replacing contact sheets with isolated photos.
    for (const source of family.options) {
      const existing = p.options.find(
        (o) => o.name.toLowerCase() === source.name.toLowerCase(),
      );
      if (existing)
        Object.assign(existing, {
          image: source.image,
          gallery: source.gallery ?? [source.image],
        });
      else
        p.options.push({ ...source, price: p.price, salePrice: p.salePrice });
    }
    const first = p.options[0];
    p.image = first.image;
    p.gallery = first.gallery ?? [first.image];
  }
  return result;
}
export const initialStore = enrichPhotographedProducts(baseStore);
export function hasPublishedProducts(state: StoreState, category: string) {
  return state.products.some(
    (p) => p.category === category && p.published && !p.archived && !p.concept,
  );
}

export function findItem(state: StoreState, slug: string) {
  return (
    state.products.find((p) => p.slug === slug) ??
    state.products.find((p) => p.options.some((o) => o.id === slug))
  );
}
export function itemHref(p: { slug: string }) {
  return `/products/${encodeURIComponent(p.slug)}`;
}
export function categoryHref(id: string) {
  return `/collections/${encodeURIComponent(id)}`;
}
export function slugify(value: string) {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}
export function validateStore(value: unknown): value is StoreState {
  if (!value || typeof value !== "object") return false;
  const s = value as StoreState;
  const image = (v: unknown) =>
    typeof v === "string" &&
    (v.startsWith("/images/") ||
      v.startsWith("media:") ||
      /^https:\/\/res\.cloudinary\.com\/bvtfk8xc\/image\/upload\//.test(v) ||
      /^data:image\/(jpeg|png|webp);base64,/.test(v));
  const text = (v: unknown) => typeof v === "string" && v.trim().length > 0;
  const price = (v: unknown) => Number.isSafeInteger(v) && (v as number) >= 0;
  const validPrice = (p: { price: number; salePrice?: number }) =>
    price(p.price) &&
    (p.salePrice === undefined ||
      (price(p.salePrice) && p.salePrice < p.price));
  if (
    s.version !== 1 ||
    s.currency !== "GBP" ||
    !Array.isArray(s.categories) ||
    !Array.isArray(s.products)
  )
    return false;
  if (
    !s.categories.every(
      (c) =>
        !!c &&
        typeof c === "object" &&
        text(c.id) &&
        text(c.name) &&
        image(c.image) &&
        [c.title, c.subtitle, c.description, c.number, c.colour].every(
          (v) => typeof v === "string",
        ) &&
        typeof c.editorial === "boolean",
    )
  )
    return false;
  const ids = new Set(s.categories.map((c) => c.id));
  if (
    ids.size !== s.categories.length ||
    new Set(s.products.map((p) => p?.slug)).size !== s.products.length
  )
    return false;
  return s.products.every(
    (p) =>
      !!p &&
      typeof p === "object" &&
      text(p.slug) &&
      text(p.name) &&
      ids.has(p.category) &&
      image(p.image) &&
      typeof p.description === "string" &&
      typeof p.colour === "string" &&
      Array.isArray(p.gallery) &&
      p.gallery.length > 0 &&
      p.gallery.every(image) &&
      validPrice(p) &&
      typeof p.published === "boolean" &&
      typeof p.pricingConfirmed === "boolean" &&
      typeof p.concept === "boolean" &&
      ["supplied", "generated"].includes(p.provenance) &&
      (p.provenance !== "generated" || p.concept) &&
      Array.isArray(p.sizes) &&
      p.sizes.length > 0 &&
      p.sizes.every(text) &&
      Array.isArray(p.options) &&
      p.options.length > 0 &&
      new Set(p.options.map((o) => o?.id)).size === p.options.length &&
      p.options.every(
        (o) =>
          !!o &&
          typeof o === "object" &&
          text(o.id) &&
          text(o.name) &&
          image(o.image) &&
          (o.gallery === undefined ||
            (Array.isArray(o.gallery) && o.gallery.every(image))) &&
          validPrice(o),
      ),
  );
}
