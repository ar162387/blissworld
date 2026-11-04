"use client";
import Image from "next/image";
import Link from "next/link";
import type { Product } from "@/data/catalogue";
import { findItem, itemHref, type StoreProduct } from "@/data/store";
import { useStore } from "./store/StoreProvider";
import { Price } from "./store/Price";
import { Arrow } from "./Icons";
export function ProductCard({ product }: { product: Product | StoreProduct }) {
  const { store } = useStore();
  const p = findItem(store, product.slug);
  if (!p || !p.published) return null;
  const c = store.categories.find((c) => c.id === p.category);
  const option = p.options.reduce(
    (best, o) =>
      (o.salePrice ?? o.price) < (best.salePrice ?? best.price) ? o : best,
    p.options[0],
  );
  const varying = p.options.some(
    (o) => (o.salePrice ?? o.price) !== (option.salePrice ?? option.price),
  );
  return (
    <Link
      href={itemHref(p)}
      className={`product-card ${p.concept ? "concept-product" : ""}`}
    >
      <div className="product-image">
        <Image
          src={p.image}
          alt={`${p.name} in ${p.colour}`}
          fill
          sizes="(max-width: 600px) 45vw, (max-width: 1000px) 44vw, 30vw"
          unoptimized={
            p.image.startsWith("data:") || p.image.startsWith("blob:")
          }
        />
        {p.concept && <span className="image-badge">CONCEPT EDITORIAL</span>}
        <span className="product-arrow">
          <Arrow diagonal />
        </span>
      </div>
      <div className="product-meta">
        <p className="eyebrow">{c?.name}</p>
        <h3>{p.name}</h3>
        <p className="product-colour">
          {p.options.length > 1
            ? `${p.options.length} ${p.attributes?.[0]?.name.toLowerCase() === "colour" ? "colours" : "options"}`
            : p.colour}
          {p.sizes.length > 1 ? ` · ${p.sizes[0]}–${p.sizes.at(-1)}` : ""}
        </p>
        {!p.concept && (
          <>
            {varying && <span className="price-from">From</span>}
            <Price price={option.price} salePrice={option.salePrice} />
          </>
        )}
      </div>
    </Link>
  );
}
