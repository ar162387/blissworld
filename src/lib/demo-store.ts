"use client";
import { create } from "zustand";
import { validateStore, type StoreState } from "@/data/store";
import {
  seedData,
  unitPrice,
  reconcile,
  totals,
  type DemoData,
  type Address,
  type Order,
} from "./commerce";
import { allMedia, putMedia, blobData } from "./media";
const KEY = "blissworld.demo.v2";
const integer = (v: unknown) => Number.isSafeInteger(v) && Number(v) >= 0;
export function validDemo(value: unknown): value is DemoData {
  if (!value || typeof value !== "object") return false;
  const d = value as DemoData;
  try {
    if (
      d.version !== 2 ||
      !validateStore(d.catalogue) ||
      !Array.isArray(d.discounts) ||
      !Array.isArray(d.cart) ||
      !Array.isArray(d.orders)
    )
      return false;
    if (
      !d.settings ||
      typeof d.settings.name !== "string" ||
      typeof d.settings.description !== "string" ||
      ![d.settings.lowStock, d.settings.delivery].every(integer) ||
      (d.settings.freeDelivery !== null && !integer(d.settings.freeDelivery))
    )
      return false;
    if (
      !d.catalogue.products.every(
        (p) =>
          Array.isArray(p.attributes) &&
          new Set(p.attributes.map((a) => a.id)).size === p.attributes.length &&
          p.attributes.every(
            (a) =>
              a.id &&
              a.name.trim() &&
              Array.isArray(a.values) &&
              a.values.length &&
              a.values.every((v) => typeof v === "string" && v.trim()) &&
              new Set(a.values).size === a.values.length,
          ) &&
          Array.isArray(p.combinations) &&
          p.combinations.length > 0 &&
          new Set(p.combinations.map((v) => v.id)).size ===
            p.combinations.length &&
          new Set(
            p.combinations.map((v) =>
              JSON.stringify(Object.entries(v.values).sort()),
            ),
          ).size === p.combinations.length &&
          p.combinations.every(
            (v) =>
              v.id &&
              v.sku.trim() &&
              integer(v.price) &&
              integer(v.stock) &&
              typeof v.enabled === "boolean" &&
              (v.salePrice === undefined ||
                (integer(v.salePrice) && v.salePrice < v.price)) &&
              p.attributes!.length === Object.keys(v.values).length &&
              p.attributes!.every((a) => a.values.includes(v.values[a.id])) &&
              Array.isArray(v.gallery) &&
              v.gallery.every(
                (image) =>
                  typeof image === "string" &&
                  (image.startsWith("/images/") ||
                    image.startsWith("media:") ||
                    /^data:image\/(jpeg|png|webp);base64,/.test(image)),
              ),
          ),
      )
    )
      return false;
    if (
      !d.discounts.every(
        (x) =>
          x.id &&
          x.name.trim() &&
          ["percent", "fixed"].includes(x.kind) &&
          Number.isFinite(x.value) &&
          x.value > 0 &&
          (x.kind === "percent" ? x.value <= 100 : integer(x.value)) &&
          typeof x.enabled === "boolean" &&
          ["category", "products"].includes(x.target) &&
          Array.isArray(x.products) &&
          (x.target === "category"
            ? d.catalogue.categories.some((c) => c.id === x.category)
            : x.products.length > 0 &&
              x.products.every((id) =>
                d.catalogue.products.some((p) => p.slug === id),
              )),
      )
    )
      return false;
    if (
      !d.cart.every(
        (l) =>
          typeof l.productId === "string" &&
          typeof l.variantId === "string" &&
          integer(l.quantity) &&
          l.quantity > 0,
      ) ||
      new Set(d.cart.map((l) => `${l.productId}:${l.variantId}`)).size !==
        d.cart.length
    )
      return false;
    return (
      d.orders.every(
        (o) =>
          o.id &&
          typeof o.created === "string" &&
          Number.isFinite(Date.parse(o.created)) &&
          ["Processing", "Shipped", "Delivered", "Cancelled"].includes(
            o.status,
          ) &&
          typeof o.sample === "boolean" &&
          o.customer &&
          ["name", "email", "address", "city", "postcode", "country"].every(
            (key) => typeof o.customer[key as keyof Address] === "string",
          ) &&
          Array.isArray(o.lines) &&
          o.lines.length &&
          o.lines.every(
            (l) =>
              [
                "name",
                "attributes",
                "sku",
                "categoryId",
                "categoryName",
                "image",
                "productId",
                "variantId",
              ].every((key) => typeof l[key as keyof typeof l] === "string") &&
              integer(l.quantity) &&
              l.quantity > 0 &&
              integer(l.price) &&
              integer(l.original),
          ) &&
          [o.total, o.subtotal, o.delivery].every(integer) &&
          o.subtotal ===
            o.lines.reduce((n, l) => n + l.price * l.quantity, 0) &&
          o.total === o.subtotal + o.delivery,
      ) && new Set(d.orders.map((o) => o.id)).size === d.orders.length
    );
  } catch {
    return false;
  }
}
export const cataloguePersistence = {
  read() {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const value: unknown = JSON.parse(raw);
    if (!validDemo(value))
      throw new Error(
        "Saved demo data could not be read. Export or reset the demo from Settings.",
      );
    return value;
  },
  write(data: DemoData) {
    localStorage.setItem(KEY, JSON.stringify(data));
  },
};
type State = {
  data: DemoData;
  ready: boolean;
  error: string;
  notice: string;
  media: Record<string, string>;
  cartOpen: boolean;
  hydrate: () => Promise<void>;
  commit: (data: DemoData) => boolean;
  setQuantity: (productId: string, variantId: string, quantity: number) => void;
  setCartOpen: (open: boolean) => void;
  addMedia: (id: string, url: string) => void;
  placeOrder: (address: Address) => string | null;
  orderStatus: (id: string, status: Order["status"]) => void;
  reset: () => void;
  exportDemo: () => Promise<void>;
  importDemo: (file: File) => Promise<boolean>;
};
let hydrating: Promise<void> | null = null;
export const useCommerce = create<State>((set, get) => ({
  data: seedData(),
  ready: false,
  error: "",
  notice: "",
  media: {},
  cartOpen: false,
  hydrate: () => {
    if (hydrating) return hydrating;
    hydrating = (async () => {
      try {
        const stored = cataloguePersistence.read();
        const data = stored ?? get().data;
        set({ data: { ...data, cart: reconcile(data).cart } });
        const media = await allMedia();
        const urls = Object.fromEntries(
          Object.entries(media).map(([id, blob]) => [
            id,
            URL.createObjectURL(blob),
          ]),
        );
        const checked = reconcile(data);
        set({
          data: { ...data, cart: checked.cart },
          media: urls,
          ready: true,
          notice: checked.changed
            ? "Your bag was updated to match available stock."
            : "",
        });
      } catch (e) {
        set({
          ready: true,
          error:
            e instanceof Error ? e.message : "Saved data could not be loaded.",
        });
      }
    })();
    return hydrating;
  },
  commit: (data) => {
    const next = { ...data };
    for (const order of get().data.orders.filter(
      (o) => !o.sample && o.status !== "Cancelled",
    ))
      for (const line of order.lines) {
        if (
          !next.orders.some(
            (o) => o.id === order.id && o.status !== "Cancelled",
          )
        )
          continue;
        if (
          !next.catalogue.products
            .find((p) => p.slug === line.productId)
            ?.combinations?.some((v) => v.id === line.variantId)
        ) {
          set({
            error:
              "This variation belongs to an existing demo order. Disable it instead of removing it, or cancel the order first.",
          });
          return false;
        }
      }
    const checked = reconcile(next);
    next.cart = checked.cart;
    if (!validDemo(next)) {
      set({
        error:
          "Check required fields, unique variations, prices, stock quantities, and category relationships.",
      });
      return false;
    }
    try {
      cataloguePersistence.write(next);
      set({
        data: next,
        error: "",
        notice: checked.changed
          ? "Your bag was updated because availability changed."
          : "",
      });
      return true;
    } catch {
      set({
        error:
          "Changes could not be saved. Browser storage may be full or unavailable. The last saved data has been kept.",
      });
      return false;
    }
  },
  setQuantity: (productId, variantId, quantity) => {
    const { data } = get();
    const p = data.catalogue.products.find((p) => p.slug === productId),
      v = p?.combinations?.find((v) => v.id === variantId);
    const safe =
      p && v && p.published && !p.archived && !p.concept && v.enabled
        ? Math.min(Math.max(0, Math.floor(quantity) || 0), v.stock)
        : 0;
    const cart = data.cart.filter(
      (l) => l.productId !== productId || l.variantId !== variantId,
    );
    if (safe > 0) cart.push({ productId, variantId, quantity: safe });
    get().commit({ ...data, cart });
  },
  setCartOpen: (cartOpen) => set({ cartOpen }),
  addMedia: (id, url) => set((s) => ({ media: { ...s.media, [id]: url } })),
  placeOrder: (customer) => {
    const { data } = get();
    const checked = reconcile(data);
    if (checked.changed) {
      get().commit({ ...data, cart: checked.cart });
      set({
        error:
          "Stock changed. Review your updated bag before placing the order.",
      });
      return null;
    }
    const summary = totals(data);
    if (
      !summary.lines.length ||
      Object.values(customer).some((v) => !v.trim())
    ) {
      set({
        error: "Complete your delivery details and add an available item.",
      });
      return null;
    }
    const id = `BW-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
    const order: Order = {
      id,
      created: new Date().toISOString(),
      status: "Processing",
      customer: { ...customer },
      lines: structuredClone(summary.lines),
      subtotal: summary.subtotal,
      delivery: summary.delivery,
      total: summary.total,
      sample: false,
    };
    const catalogue = structuredClone(data.catalogue);
    for (const line of order.lines) {
      const v = catalogue.products
        .find((p) => p.slug === line.productId)!
        .combinations!.find((v) => v.id === line.variantId)!;
      v.stock -= line.quantity;
    }
    return get().commit({
      ...data,
      catalogue,
      orders: [order, ...data.orders],
      cart: [],
    })
      ? id
      : null;
  },
  orderStatus: (id, status) => {
    const { data } = get();
    const order = data.orders.find((o) => o.id === id);
    if (!order || order.status === status || order.status === "Cancelled")
      return;
    const catalogue = structuredClone(data.catalogue);
    if (status === "Cancelled" && !order.sample)
      for (const line of order.lines) {
        const v = catalogue.products
          .find((p) => p.slug === line.productId)
          ?.combinations?.find((v) => v.id === line.variantId);
        if (v) v.stock += line.quantity;
      }
    get().commit({
      ...data,
      catalogue,
      orders: data.orders.map((o) => (o.id === id ? { ...o, status } : o)),
    });
  },
  reset: () => {
    if (get().commit(seedData()))
      set({
        notice: "Demo reset to the original sample catalogue and orders.",
      });
  },
  exportDemo: async () => {
    const blobs = await allMedia();
    const media = Object.fromEntries(
      await Promise.all(
        Object.entries(blobs).map(async ([id, blob]) => [
          id,
          await blobData(blob),
        ]),
      ),
    );
    const blob = new Blob(
      [JSON.stringify({ data: get().data, media }, null, 2)],
      { type: "application/json" },
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "blissworld-demo.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  },
  importDemo: async (file) => {
    try {
      const parsed = JSON.parse(await file.text());
      let data = parsed.data ?? parsed;
      if (!validDemo(data))
        throw new Error(
          "Invalid or incompatible backup. Your current demo has been kept.",
        );
      const entries = Object.entries(parsed.media ?? {});
      const existing = await allMedia();
      const staged: { oldId: string; newId: string; blob: Blob }[] = [];
      for (const [id, value] of entries) {
        if (
          !id.startsWith("media:") ||
          typeof value !== "string" ||
          !/^data:image\/(jpeg|png|webp);base64,/.test(value)
        )
          throw new Error("The backup contains invalid images.");
        const blob = await (await fetch(value)).blob();
        staged.push({ oldId: id, newId: `media:${crypto.randomUUID()}`, blob });
      }
      const mappings = new Map(staged.map((item) => [item.oldId, item.newId]));
      data = JSON.parse(
        JSON.stringify(data, (_key, value) => {
          if (typeof value === "string" && value.startsWith("media:")) {
            if (mappings.has(value)) return mappings.get(value);
            if (!existing[value])
              throw new Error(
                "This backup is missing uploaded images. Export a complete backup from the source browser.",
              );
          }
          return value;
        }),
      );
      const urls: Record<string, string> = {};
      for (const item of staged) {
        await putMedia(item.blob, item.newId);
        urls[item.newId] = URL.createObjectURL(item.blob);
      }
      if (!get().commit(data)) return false;
      set((s) => ({
        media: { ...s.media, ...urls },
        notice: "Demo backup restored.",
      }));
      return true;
    } catch (e) {
      set({
        error: e instanceof Error ? e.message : "Backup could not be imported.",
      });
      return false;
    }
  },
}));
// Compatibility projection keeps existing storefront components on the same catalogue and price rules.
export function storefrontCatalogue(
  data: DemoData,
  media: Record<string, string>,
): StoreState {
  const image = (src: string) =>
    src.startsWith("media:")
      ? (media[src] ?? "/images/monogram-transparent.webp")
      : src;
  const categories = data.catalogue.categories
    .filter((c) => !c.archived)
    .map((c) => ({ ...c, image: image(c.image) }));
  const products = data.catalogue.products
    .filter((p) => !p.archived && categories.some((c) => c.id === p.category))
    .map((p) => {
      const enabled = (p.combinations ?? []).filter((v) => v.enabled);
      const variants = enabled.length ? enabled : (p.combinations ?? []);
      const priced = variants.map((v) => ({
        ...v,
        current: unitPrice(p, v, data.discounts),
      }));
      const cheapest = priced.reduce<(typeof priced)[number] | undefined>(
        (a, b) => (!a || b.current < a.current ? b : a),
        undefined,
      );
      const options = p.options.map((o) => {
        const matches = priced.filter(
          (v) => v.optionId === o.id || v.values.colour === o.name,
        );
        const v = matches.reduce<(typeof priced)[number] | undefined>(
          (a, b) => (!a || b.current < a.current ? b : a),
          undefined,
        );
        return {
          ...o,
          image: image(o.image),
          gallery: o.gallery?.map(image),
          price: v?.price ?? o.price,
          salePrice: v
            ? v.current < v.price
              ? v.current
              : undefined
            : o.salePrice,
        };
      });
      return {
        ...p,
        image: image(p.image),
        gallery: p.gallery.map(image),
        options,
        price: cheapest?.price ?? p.price,
        salePrice:
          cheapest && cheapest.current < cheapest.price
            ? cheapest.current
            : undefined,
        combinations: p.combinations?.map((v) => ({
          ...v,
          gallery: v.gallery.map(image),
        })),
      };
    });
  return { ...data.catalogue, categories, products };
}
