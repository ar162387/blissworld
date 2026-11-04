"use client";
import { useState } from "react";
import Link from "next/link";
import type { Product } from "@/data/catalogue";
import { findItem, categoryHref, type StoreProduct } from "@/data/store";
import { useStore } from "./store/StoreProvider";
import { useCommerce } from "@/lib/demo-store";
import { unitPrice } from "@/lib/commerce";
import { Price } from "./store/Price";
import { ProductCard } from "./ProductCard";
import { MediaImage, Quantity } from "./commerce/Shared";
export function ProductDetail({
  product,
}: {
  product: Product | StoreProduct;
}) {
  const { store, ready } = useStore();
  const data = useCommerce((s) => s.data),
    setQuantity = useCommerce((s) => s.setQuantity),
    openCart = useCommerce((s) => s.setCartOpen);
  const p = findItem(store, product.slug);
  const raw = p ? findItem(data.catalogue, p.slug) : undefined;
  const [selected, setSelected] = useState(""),
    [active, setActive] = useState(0),
    [zoom, setZoom] = useState(false);
  if (!p || !raw || !p.published)
    return (
      <section className="empty-state">
        <h1>
          {ready
            ? "This piece is currently unavailable."
            : "Opening the collection…"}
        </h1>
        <Link href="/catalogue">Explore the collection</Link>
      </section>
    );
  const combinations = p.combinations ?? [];
  const variant =
    combinations.find((v) => v.id === selected) ??
    combinations.find((v) => v.optionId === product.slug && v.enabled) ??
    combinations.find((v) => v.enabled && v.stock > 0) ??
    combinations[0];
  const rawVariant = raw.combinations?.find((v) => v.id === variant?.id);
  const gallery = variant?.gallery.length ? variant.gallery : p.gallery;
  const c = store.categories.find((c) => c.id === p.category);
  const quantity =
    data.cart.find((l) => l.productId === p.slug && l.variantId === variant?.id)
      ?.quantity ?? 0;
  const available =
    !!variant && variant.enabled && variant.stock > 0 && !p.concept;
  const current = rawVariant
    ? unitPrice(raw, rawVariant, data.discounts)
    : p.price;
  const related = store.products
    .filter(
      (x) =>
        !x.concept &&
        x.published &&
        x.category === p.category &&
        x.slug !== p.slug,
    )
    .slice(0, 3);
  function select(id: string) {
    setSelected(id);
    setActive(0);
    setZoom(false);
  }
  return (
    <>
      <section className="product-detail">
        <div className="product-gallery">
          <button
            className={`gallery-main commerce-gallery ${zoom ? "is-zoomed" : ""}`}
            aria-label="Toggle photograph zoom"
            aria-pressed={zoom}
            onClick={() => setZoom(!zoom)}
          >
            <MediaImage
              src={gallery[active] ?? gallery[0]}
              alt={`${p.name} — ${variant ? Object.values(variant.values).join(" / ") : ""}`}
            />
            <span className="zoom-hint">
              Click to {zoom ? "reduce" : "magnify"}
            </span>
            {p.concept && (
              <span className="image-badge">CONCEPT EDITORIAL</span>
            )}
          </button>
          {gallery.length > 1 && (
            <div className="commerce-thumbs">
              {gallery.map((src, i) => (
                <button
                  key={`${src}-${i}`}
                  aria-label={`View photograph ${i + 1}`}
                  aria-pressed={active === i}
                  onClick={() => {
                    setActive(i);
                    setZoom(false);
                  }}
                >
                  <MediaImage src={src} />
                </button>
              ))}
            </div>
          )}
          <p className="gallery-note">
            {p.concept
              ? "Concept editorial · Not available to purchase."
              : "Original product photography · Demo inventory"}
          </p>
        </div>
        <div className="detail-copy">
          <div className="breadcrumbs">
            <Link href="/catalogue">Collection</Link>
            <span>/</span>
            <Link href={categoryHref(p.category)}>{c?.name}</Link>
          </div>
          <p className="eyebrow">{c?.name}</p>
          <h1>{p.name}</h1>
          {!p.concept && (
            <Price
              price={variant?.price ?? p.price}
              salePrice={
                current < (variant?.price ?? p.price) ? current : undefined
              }
              detailed
            />
          )}
          <p className="detail-description">{p.description}</p>
          {(p.attributes ?? []).map((a, attributeIndex) => (
            <fieldset className="size-options" key={a.id}>
              <legend>
                {a.name} <strong>{variant?.values[a.id]}</strong>
              </legend>
              <div>
                {a.values.map((value) => {
                  const exact = combinations.find(
                    (v) =>
                      v.enabled &&
                      v.values[a.id] === value &&
                      (p.attributes ?? []).every(
                        (other) =>
                          other.id === a.id ||
                          v.values[other.id] === variant?.values[other.id],
                      ),
                  );
                  const fallback =
                    combinations.find(
                      (v) =>
                        v.enabled && v.values[a.id] === value && v.stock > 0,
                    ) ??
                    combinations.find(
                      (v) => v.enabled && v.values[a.id] === value,
                    );
                  const match =
                    attributeIndex === 0
                      ? exact && exact.stock > 0
                        ? exact
                        : fallback
                      : exact;
                  return (
                    <button
                      key={value}
                      disabled={!match}
                      aria-pressed={variant?.values[a.id] === value}
                      onClick={() => match && select(match.id)}
                    >
                      {value}
                      {!match
                        ? " · unavailable"
                        : match && match.stock === 0
                          ? " · sold out"
                          : ""}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          ))}
          {variant && (
            <p className={available ? "stock-available" : "stock-unavailable"}>
              {p.concept
                ? "Editorial concept"
                : !variant.enabled
                  ? "Unavailable"
                  : variant.stock === 0
                    ? "Out of stock"
                    : variant.stock <= data.settings.lowStock
                      ? `Only ${variant.stock} left · Demo stock`
                      : "In stock · Demo inventory"}
            </p>
          )}
          {!p.concept && variant && (
            <div className="purchase-controls">
              {quantity > 0 ? (
                <>
                  <Quantity
                    label={`${p.name} quantity`}
                    value={quantity}
                    max={variant.stock}
                    onChange={(n) => setQuantity(p.slug, variant.id, n)}
                  />
                  <button
                    className="button dark"
                    onClick={() => openCart(true)}
                  >
                    View bag · {quantity}
                  </button>
                </>
              ) : (
                <button
                  className="button dark"
                  disabled={!available}
                  onClick={() => {
                    setQuantity(p.slug, variant.id, 1);
                    openCart(true);
                  }}
                >
                  {available ? "Add to bag" : "Unavailable"}
                </button>
              )}
            </div>
          )}
          <p className="detail-note">
            Frontend demo · No payment is collected.
          </p>
          <details open>
            <summary>
              About this piece <span>+</span>
            </summary>
            <dl>
              <div>
                <dt>Collection</dt>
                <dd>{c?.name}</dd>
              </div>
              {(p.attributes ?? []).map((a) => (
                <div key={a.id}>
                  <dt>{a.name}</dt>
                  <dd>{variant?.values[a.id]}</dd>
                </div>
              ))}
              <div>
                <dt>SKU</dt>
                <dd>{variant?.sku}</dd>
              </div>
            </dl>
          </details>
        </div>
      </section>
      {related.length > 0 && (
        <section className="section">
          <div className="section-heading">
            <h2>
              A little more <em>inspiration.</em>
            </h2>
          </div>
          <div className="product-grid">
            {related.map((x) => (
              <ProductCard key={x.slug} product={x} />
            ))}
          </div>
        </section>
      )}
    </>
  );
}
