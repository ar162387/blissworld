import { validateStore } from "@/data/store";
import type { DemoData, Address } from "./commerce";
import { validShipping } from "./shipping";
import { validInternationalRates } from "./international-shipping";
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
      (d.settings.freeDelivery !== null && !integer(d.settings.freeDelivery)) ||
      (d.settings.shipping !== undefined && !validShipping(d.settings.shipping)) ||
      (d.settings.internationalShipping !== undefined && !validInternationalRates(d.settings.internationalShipping))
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
              integer(v.stock) &&
              typeof v.enabled === "boolean" &&
              p.attributes!.length === Object.keys(v.values).length &&
              p.attributes!.every((a) => a.values.includes(v.values[a.id])) &&
              Array.isArray(v.gallery) &&
              v.gallery.every(
                (image) =>
                  typeof image === "string" &&
                  (image.startsWith("/images/") ||
                    image.startsWith("media:") ||
                    /^https:\/\/res\.cloudinary\.com\/bvtfk8xc\/image\/upload\//.test(
                      image,
                    ) ||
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
          (x.kind === "percent"
            ? x.value <= 100 &&
              Math.abs(x.value * 100 - Math.round(x.value * 100)) < 0.000001
            : integer(x.value)) &&
          typeof x.enabled === "boolean" &&
          ["all", "category", "products"].includes(x.target) &&
          Array.isArray(x.products) &&
          (x.target === "all" ||
            (x.target === "category"
              ? d.catalogue.categories.some((c) => c.id === x.category)
              : x.products.length > 0 &&
                x.products.every((id) =>
                  d.catalogue.products.some((p) => p.slug === id),
                ))),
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
