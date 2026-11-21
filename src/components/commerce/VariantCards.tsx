import type { StoreProduct } from "@/data/store";
import { variantGroups } from "@/lib/product-variants";
import { MediaImage } from "./Shared";

export function VariantCards({
  product,
  selected,
  onSelect,
  disabled,
  inventory,
  children,
}: {
  product: StoreProduct;
  selected: string;
  onSelect: (name: string) => void;
  disabled?: boolean;
  inventory?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <div className="variant-cards" role="group" aria-label="Product options">
      {variantGroups(product)
        .filter((group) => group.name)
        .map((group) => (
          <button
            className="product-category-filter"
            key={group.name}
            type="button"
            aria-pressed={group.name === selected}
            disabled={disabled}
            onClick={() => onSelect(group.name)}
          >
            {group.photos[0] ? (
              <MediaImage src={group.photos[0]} />
            ) : (
              <span className="variant-card-placeholder">No photo</span>
            )}
            <span>{group.name}</span>
            {inventory && (
              <small>
                {group.variants.reduce((n, v) => n + v.stock, 0)} units
              </small>
            )}
          </button>
        ))}
      {children}
    </div>
  );
}
