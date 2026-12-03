import type { ReactNode } from "react";
import type { StoreProduct } from "@/data/store";
import { MediaImage } from "./Shared";

export function ProductTile({
  product,
  category,
  openLabel,
  onOpen,
  actions,
  footer,
}: {
  product: StoreProduct;
  category?: string;
  openLabel: string;
  onOpen: () => void;
  actions?: ReactNode;
  footer: ReactNode;
}) {
  const variations = product.combinations ?? [];
  const stock = variations.reduce(
    (total, variation) => total + variation.stock,
    0,
  );
  return (
    <li className="admin-product-tile">
      <button
        type="button"
        className="admin-product-preview"
        aria-label={openLabel}
        onClick={onOpen}
      >
        <MediaImage
          src={product.image || "/images/marvdeluxe-monogram.webp"}
          loading="lazy"
        />
      </button>
      {actions}
      <div className="admin-product-details">
        <strong>{product.name}</strong>
        {category && <small>{category}</small>}
        <div className="admin-product-counts">
          <span>
            {variations.length}{" "}
            {variations.length === 1 ? "variation" : "variations"}
          </span>
          {product.concept ? (
            <small>Editorial concept</small>
          ) : (
            <span className={stock === 0 ? "no-stock" : "has-stock"}>
              {stock} in stock
            </span>
          )}
        </div>
        {footer}
      </div>
    </li>
  );
}
