"use client";
import { create } from "zustand";
import { api } from "./remote";
import { checkoutAttempt, saveCheckoutAttempt } from "./checkout-attempt";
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
import { shippingCountry } from "./international-shipping";
import { allMedia, putMedia, blobData } from "./media";
const KEY = "blissworld.demo.v2";
import { validDemo } from "./validation";
export { validDemo } from "./validation";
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
  connected: boolean;
  admin: boolean;
  onlineCheckout: boolean;
  orderRequests: boolean;
  saving: boolean;
  uploading: number;
  revision: number;
  refresh: (admin?: boolean, shared?: boolean) => Promise<void>;
  applySnapshot: (snapshot: { data: DemoData; revision: number }) => void;
  error: string;
  notice: string;
  media: Record<string, string>;
  cartOpen: boolean;
  deliveryCountry: string;
  setDeliveryCountry: (country: string) => void;
  hydrate: () => Promise<void>;
  commit: (
    data: DemoData,
    expectedRevision?: number,
  ) => boolean | Promise<boolean>;
  setQuantity: (productId: string, variantId: string, quantity: number) => void;
  setCartOpen: (open: boolean) => void;
  addMedia: (id: string, url: string) => void;
  finishCheckout: (requestId: string) => void;
  placeOrder: (address: Address) => string | null | Promise<string | null>;
  orderStatus: (id: string, status: Order["status"]) => void;
  reset: () => void;
  exportDemo: () => Promise<void>;
  importDemo: (file: File) => Promise<boolean>;
};
let hydrating: Promise<void> | null = null;
export const useCommerce = create<State>((set, get) => ({
  data: seedData(),
  ready: false,
  connected: false,
  admin: false,
  onlineCheckout: false,
  orderRequests: false,
  saving: false,
  uploading: 0,
  revision: 0,
  applySnapshot: (snapshot) => {
    const current = { ...snapshot.data, cart: get().data.cart };
    const reserved = checkoutAttempt()?.cart ?? [];
    // A reservation lowers server stock before the shopper returns from Stripe.
    const held = current.cart.filter((line) =>
      reserved.some(
        (item) =>
          item.productId === line.productId &&
          item.variantId === line.variantId,
      ),
    );
    const checked = reconcile({
      ...current,
      cart: current.cart.filter((line) => !held.includes(line)),
    });
    checked.cart.push(...held);
    set({
      data: { ...current, cart: checked.cart },
      revision: snapshot.revision,
      ready: true,
      notice: checked.changed
        ? "Your bag was updated to match current availability."
        : "",
    });
    try {
      localStorage.setItem("marvdeluxe.cart.v1", JSON.stringify(checked.cart));
    } catch {
      set({
        notice:
          "Your bag is available for this visit, but browser storage is unavailable.",
      });
    }
  },
  refresh: async (admin = false, shared = false) => {
    if (!get().connected && !admin) return;
    // Checkout changes stock, so it reads past the CDN copy unless told otherwise.
    const snapshot = await api(
      admin
        ? "/api/admin/state"
        : shared
          ? "/api/store"
          : `/api/store?fresh=${crypto.randomUUID()}`,
    );
    if (!snapshot.data) throw new Error("Store data is unavailable.");
    if (admin) set({ admin: true, connected: true });
    get().applySnapshot(snapshot);
  },
  error: "",
  notice: "",
  media: {},
  cartOpen: false,
  deliveryCountry: "GB",
  setDeliveryCountry: (deliveryCountry) => {
    set({ deliveryCountry });
    try {
      localStorage.setItem("marvdeluxe.delivery-country", deliveryCountry);
    } catch {}
  },
  hydrate: () => {
    if (hydrating) return hydrating;
    hydrating = (async () => {
      try {
        const remote = await api("/api/store");
        if (remote.connected) {
          let cart = [];
          let deliveryCountry = "GB";
          try {
            const saved = localStorage.getItem("marvdeluxe.delivery-country");
            if (saved && shippingCountry(saved, remote.data.settings.internationalShipping))
              deliveryCountry = saved;
            const raw = JSON.parse(
              localStorage.getItem("marvdeluxe.cart.v1") || "[]",
            );
            if (Array.isArray(raw))
              cart = raw.filter(
                (l) =>
                  l &&
                  typeof l.productId === "string" &&
                  typeof l.variantId === "string" &&
                  Number.isSafeInteger(l.quantity) &&
                  l.quantity > 0,
              );
          } catch {}
          set({
            connected: true,
            deliveryCountry,
            onlineCheckout: remote.onlineCheckout === true,
            orderRequests: remote.orderRequests === true,
            data: { ...remote.data, cart },
          });
          if (get().admin) await get().refresh(true);
          else get().applySnapshot(remote);
          return;
        }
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
          data: {
            ...get().data,
            catalogue: {
              ...get().data.catalogue,
              products: [],
              categories: [],
            },
            orders: [],
            cart: [],
          },
          ready: true,
          error:
            e instanceof Error ? e.message : "Saved data could not be loaded.",
        });
      }
    })();
    return hydrating;
  },
  commit: (data, expectedRevision) => {
    if (get().uploading > 0) {
      set({
        error: "Wait for the photographs to finish uploading before saving.",
      });
      return false;
    }
    if (get().connected)
      return (async () => {
        if (get().saving) {
          set({ error: "Please wait for the current save to finish." });
          return false;
        }
        if (!validDemo(data)) {
          set({
            error:
              "Check required fields, unique variations, prices and stock.",
          });
          return false;
        }
        set({ saving: true, error: "" });
        try {
          const snapshot = await api("/api/admin/state", {
            method: "PUT",
            body: JSON.stringify({
              data,
              revision: expectedRevision ?? get().revision,
            }),
          });
          get().applySnapshot(snapshot);
          return true;
        } catch (e) {
          set({
            error:
              e instanceof Error ? e.message : "Changes could not be saved.",
          });
          return false;
        } finally {
          set({ saving: false });
        }
      })();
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
    if (get().connected) {
      const checked = reconcile({ ...data, cart });
      set({ data: { ...data, cart: checked.cart } });
      try {
        localStorage.setItem(
          "marvdeluxe.cart.v1",
          JSON.stringify(checked.cart),
        );
      } catch {
        set({
          notice:
            "Your bag is available for this visit, but browser storage is unavailable.",
        });
      }
      return;
    }
    get().commit({ ...data, cart });
  },
  setCartOpen: (cartOpen) => set({ cartOpen }),
  addMedia: (id, url) => set((s) => ({ media: { ...s.media, [id]: url } })),
  finishCheckout: (requestId) => {
    const attempt = checkoutAttempt();
    if (attempt?.requestId !== requestId) return;
    saveCheckoutAttempt(null);
    const cart = get().data.cart.flatMap((line) => {
      const purchased = attempt.cart.find(
        (item) =>
          item.productId === line.productId &&
          item.variantId === line.variantId,
      );
      const quantity = line.quantity - (purchased?.quantity ?? 0);
      return quantity > 0 ? [{ ...line, quantity }] : [];
    });
    set((state) => ({ data: { ...state.data, cart } }));
    try {
      localStorage.setItem("marvdeluxe.cart.v1", JSON.stringify(cart));
    } catch {}
    void get()
      .refresh()
      .catch(() => {});
  },
  placeOrder: (customer) => {
    if (get().orderRequests)
      return (async () => {
        if (get().saving) return null;
        set({ saving: true, error: "" });
        try {
          let requestId = sessionStorage.getItem("marvdeluxe.checkout.request");
          if (!requestId) {
            requestId = crypto.randomUUID();
            sessionStorage.setItem("marvdeluxe.checkout.request", requestId);
          }
          const state = get().data,
            quote = totals(state);
          const result = await api("/api/orders", {
            method: "POST",
            body: JSON.stringify({
              requestId,
              customer,
              cart: state.cart,
              total: quote.total,
              lines: quote.lines,
            }),
          });
          set((s) => ({ data: { ...s.data, cart: [] } }));
          // A confirmed order must stay successful even if storage becomes full.
          try {
            localStorage.setItem("marvdeluxe.cart.v1", "[]");
            sessionStorage.removeItem("marvdeluxe.checkout.request");
          } catch {}
          await get()
            .refresh()
            .catch(() => {});
          return result.id as string;
        } catch (e) {
          await get()
            .refresh()
            .catch(() => {});
          set({
            error:
              e instanceof Error ? e.message : "Order could not be placed.",
          });
          return null;
        } finally {
          set({ saving: false });
        }
      })();
    if (get().connected) return null;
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
    if (get().connected) {
      void (async () => {
        set({ saving: true, error: "" });
        try {
          get().applySnapshot(
            await api("/api/admin/orders", {
              method: "PATCH",
              body: JSON.stringify({ id, status }),
            }),
          );
        } catch (e) {
          set({
            error:
              e instanceof Error ? e.message : "Order could not be updated.",
          });
        } finally {
          set({ saving: false });
        }
      })();
      return;
    }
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
    if (get().connected) {
      set({ error: "Resetting live inventory and orders is disabled." });
      return;
    }
    if (get().commit(seedData()))
      set({
        notice: "Demo reset to the original sample catalogue and orders.",
      });
  },
  exportDemo: async () => {
    const blobs = get().connected ? {} : await allMedia();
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
    a.download = "marvdeluxe-store-export.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  },
  importDemo: async (file) => {
    try {
      if (get().connected)
        throw new Error(
          "Restoring demo backups into the live database is disabled.",
        );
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
      if (!(await get().commit(data))) return false;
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
// Resolve media and project the effective product price for the storefront.
export function storefrontCatalogue(
  data: DemoData,
  media: Record<string, string>,
): StoreState {
  const image = (src: string) =>
    src.startsWith("media:")
      ? (media[src] ?? "/images/marvdeluxe-monogram.webp")
      : src;
  const categories = data.catalogue.categories
    .filter((c) => !c.archived)
    .map((c) => ({ ...c, image: image(c.image) }));
  const products = data.catalogue.products
    .filter((p) => !p.archived && categories.some((c) => c.id === p.category))
    .map((p) => {
      const current = unitPrice(p, data.discounts);
      const salePrice = current < p.price ? current : undefined;
      return {
        ...p,
        image: image(p.image),
        gallery: p.gallery.map(image),
        options: p.options.map((option) => ({
          ...option,
          image: image(option.image),
          gallery: option.gallery?.map(image),
          price: p.price,
          salePrice,
        })),
        salePrice,
        combinations: p.combinations?.map((v) => ({
          ...v,
          gallery: v.gallery.map(image),
        })),
      };
    });
  return { ...data.catalogue, categories, products };
}
