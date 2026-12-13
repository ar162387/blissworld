"use client";
import { StoreLink as Link } from "@/components/StoreLink";
import Image from "next/image";
import { useStore } from "./StoreProvider";
import { categoryHref } from "@/data/store";
import { storefrontMotto } from "@/lib/brand";
import "../Shopping.css";
export function HomeMoodBoard() {
  const { store, ready } = useStore();
  const cards = ready
    ? store.categories.flatMap((category) => {
        const products = store.products.filter(
          (product) =>
            product.category === category.id &&
            product.published &&
            !product.concept,
        );
        const available = products
          .flatMap((product) => product.combinations ?? [])
          .find(
            (variant) =>
              variant.enabled && variant.stock > 0 && variant.gallery.length,
          );
        const image = available?.gallery[0] ?? products[0]?.image;
        return image ? [{ category, image }] : [];
      })
    : [];
  return (
    <section
      className="home-shop"
      id="collections"
      aria-labelledby="home-shop-title"
    >
      <div className="home-shop-heading">
        <div>
          <p className="eyebrow">EXPLORE YOUR EVERYDAY WORLD</p>
          <h1 id="home-shop-title">
            Walk into the room <em>like you belong there.</em>
          </h1>
          <p className="home-shop-motto">{storefrontMotto}</p>
        </div>
        <Link href="/catalogue">Shop all pieces</Link>
      </div>
      <div className="category-moodboard">
        {cards.map(({ category, image }, index) => (
          <Link
            className={`category-mood-card category-mood-${category.id}`}
            key={category.id}
            href={categoryHref(category.id)}
            style={{ background: category.id === "handbags" ? "#fff" : category.colour }}
          >
            <Image
              src={image}
              alt=""
              fill
              sizes="(max-width:700px) 95vw, 45vw"
              priority={index < 3}
              unoptimized={
                image.startsWith("data:") || image.startsWith("blob:")
              }
            />
            <span className="category-mood-label">
              <span>
                <span className="category-mood-action">
                  Explore the collection
                </span>
                <span className="category-mood-name">{category.name}</span>
              </span>
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
