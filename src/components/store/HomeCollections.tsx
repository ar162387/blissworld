"use client";
import Image from "next/image";
import Link from "next/link";
import { useStore } from "./StoreProvider";
import { categoryHref } from "@/data/store";
import { ProductCard } from "../ProductCard";
import { Arrow } from "../Icons";
export function HomeCollections() {
  const { store } = useStore();
  return (
    <div className="collection-grid">
      {store.categories.map((c) => (
        <Link
          className={`collection-tile collection-${c.id}`}
          key={c.id}
          href={categoryHref(c.id)}
          style={{ backgroundColor: c.colour }}
        >
          <div className="collection-image">
            <Image
              src={c.image}
              alt={`${c.name}${c.editorial ? " — branded concept editorial" : ""}`}
              fill
              sizes="(max-width:600px) 90vw, 46vw"
              unoptimized={
                c.image.startsWith("data:") || c.image.startsWith("blob:")
              }
            />
            {c.editorial && (
              <span className="tile-concept">CONCEPT EDITORIAL</span>
            )}
          </div>
          <div className="collection-label">
            <div>
              <p className="eyebrow">COLLECTION {c.number}</p>
              <h3>{c.name}</h3>
            </div>
            <span className="round-arrow">
              <Arrow diagonal />
            </span>
          </div>
        </Link>
      ))}
    </div>
  );
}
export function FeaturedProducts() {
  const { store } = useStore();
  const list = store.products
    .filter((p) => !p.concept && p.published && p.featured)
    .slice(0, 3);
  return (
    <>
      {list.some((p) => !p.pricingConfirmed) && (
        <p className="indicative-prices">
          Illustrative pricing · Final prices to be confirmed.
        </p>
      )}
      <div className="product-grid featured-grid">
        {list.map((p) => (
          <ProductCard key={p.slug} product={p} />
        ))}
      </div>
    </>
  );
}
