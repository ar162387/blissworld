"use client";
import Image from "next/image";
import { StoreLink as Link } from "@/components/StoreLink";
import { useStore } from "./StoreProvider";
import { itemHref } from "@/data/store";
import { productBackdrop } from "@/lib/product-backdrop";
import { Price } from "./Price";
import { Arrow } from "../Icons";
import { useState } from "react";
import "./FeaturedSpotlight.css";

export function FeaturedSpotlight() {
  const { store } = useStore();
  const products = store.products.filter(
    (product) => product.published && product.featured,
  );
  const [index, setIndex] = useState(0);
  const active = index % (products.length || 1);
  const product = products[active];
  const step = (offset: number) =>
    setIndex(
      (value) =>
        ((value % products.length) + offset + products.length) %
        products.length,
    );
  if (!product) return null;
  const category = store.categories.find(
    (item) => item.id === product.category,
  );
  return (
    <section
      className="featured-spotlight"
      aria-label="Featured products"
      aria-roledescription="carousel"
    >
      <div className="spotlight-viewport">
        <div
          className="spotlight-track"
          style={{ transform: `translateX(-${active * 100}%)` }}
        >
          {products.map((item, index) => (
            <Link
              key={item.slug}
              href={itemHref(item)}
              className="spotlight-photo"
              style={productBackdrop(item)}
              tabIndex={index === active ? 0 : -1}
              aria-hidden={index !== active}
              inert={index !== active}
              aria-label={`View ${item.name}`}
            >
              <Image
                src={item.image}
                alt={`${item.name} in ${item.colour}`}
                fill
                sizes="(max-width:700px) 100vw, 55vw"
                unoptimized={
                  item.image.startsWith("data:") ||
                  item.image.startsWith("blob:")
                }
              />
            </Link>
          ))}
        </div>
      </div>
      <div className="spotlight-copy">
        <p className="eyebrow">
          IN THE SPOTLIGHT · {category?.name ?? "Our collection"}
        </p>
        <div className="spotlight-details" key={product.slug}>
          <h2>{product.name}</h2>
          <p>{product.description}</p>
          {!product.concept && (
            <Price
              price={product.price}
              salePrice={product.salePrice}
              detailed
            />
          )}
          {!product.concept && !product.pricingConfirmed && (
            <p className="spotlight-price-note">
              Illustrative pricing · Final price to be confirmed.
            </p>
          )}
          {product.concept && (
            <p className="spotlight-price-note">
              Concept editorial · Not confirmed inventory.
            </p>
          )}
          <Link className="button dark" href={itemHref(product)}>
            Discover this piece
          </Link>
        </div>
        {products.length > 1 && (
          <div className="spotlight-controls">
            <span aria-live="polite">
              {String(active + 1).padStart(2, "0")} /{" "}
              {String(products.length).padStart(2, "0")}
            </span>
            <div>
              <button
                aria-label="Previous featured product"
                onClick={() => step(-1)}
              >
                <span className="reverse">
                  <Arrow />
                </span>
              </button>
              <button
                aria-label="Next featured product"
                onClick={() => step(1)}
              >
                <Arrow />
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
