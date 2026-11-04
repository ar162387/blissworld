"use client";
import Image from "next/image";
import Link from "next/link";
import { useStore } from "./StoreProvider";
import { itemHref } from "@/data/store";
import { Price } from "./Price";
import { Arrow } from "../Icons";
import { useSlideshow } from "@/hooks/useSlideshow";
import "./FeaturedSpotlight.css";

export function FeaturedSpotlight() {
  const { store } = useStore();
  const products = store.products.filter(
    (product) => product.published && product.featured,
  );
  const show = useSlideshow(products.length);
  const product = products[show.active];
  if (!product) return null;
  const category = store.categories.find(
    (item) => item.id === product.category,
  );
  return (
    <section
      className="featured-spotlight"
      aria-label="Featured products"
      aria-roledescription="carousel"
      {...show.interaction}
    >
      <div className="spotlight-viewport">
        <div
          className="spotlight-track"
          style={{ transform: `translateX(-${show.active * 100}%)` }}
        >
          {products.map((item, index) => (
            <Link
              key={item.slug}
              href={itemHref(item)}
              className="spotlight-photo"
              tabIndex={index === show.active ? 0 : -1}
              aria-hidden={index !== show.active}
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
        <span className="spotlight-photo-label">
          THE MARVDELUXE EDIT{product.concept ? " · CONCEPT" : ""}
        </span>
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
            Discover this piece <Arrow diagonal />
          </Link>
        </div>
        {products.length > 1 && (
          <div className="spotlight-controls">
            <span aria-live={show.paused ? "polite" : "off"}>
              {String(show.active + 1).padStart(2, "0")} /{" "}
              {String(products.length).padStart(2, "0")}
            </span>
            <div>
              <button
                aria-label="Previous featured product"
                onClick={() => show.select(show.active - 1)}
              >
                <span className="reverse">
                  <Arrow />
                </span>
              </button>
              <button
                aria-label={
                  show.paused
                    ? "Play featured products"
                    : "Pause featured products"
                }
                onClick={show.toggle}
              >
                {show.paused ? "Play" : "Pause"}
              </button>
              <button
                aria-label="Next featured product"
                onClick={() => show.select(show.active + 1)}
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
