import { useRef, useState } from "react";
import type { StoreProduct } from "@/data/store";
import { useCommerce } from "@/lib/demo-store";
import {
  loadProductPhotos,
  primaryAttribute,
  variantGroups,
} from "@/lib/product-variants";
import { Overlay } from "./Overlay";
import { VariantCards } from "./VariantCards";

export function ProductInventory({
  product,
  onClose,
}: {
  product: StoreProduct;
  onClose: () => void;
}) {
  const saving = useCommerce((state) => state.saving);
  const revision = useRef(useCommerce.getState().revision);
  const [initial] = useState(() => loadProductPhotos(product));
  const [quantities, setQuantities] = useState<Record<string, string>>({});
  const [selected, setSelected] = useState("");
  const [error, setError] = useState("");
  const primary = primaryAttribute(initial);
  const variants =
    initial.combinations?.map((variant) => {
      const stock = Number(quantities[variant.id]);
      return {
        ...variant,
        stock: Number.isInteger(stock) && stock >= 0 ? stock : variant.stock,
      };
    }) ?? [];
  const preview = { ...initial, combinations: variants };
  const groups = variantGroups(preview);
  const group = groups.find((item) => item.name === selected) ?? groups[0];
  const total = variants.reduce((sum, variant) => sum + variant.stock, 0);
  const close = () => {
    if (
      !saving &&
      (!Object.keys(quantities).length ||
        window.confirm("Discard unsaved stock changes?"))
    )
      onClose();
  };
  return (
    <Overlay
      title="Product inventory"
      width="medium"
      showError={false}
      onClose={close}
    >
      <form
        className="workspace-compact-form"
        onSubmit={async (event) => {
          event.preventDefault();
          setError("");
          if (
            Object.values(quantities).some(
              (value) => !/^\d+$/.test(value) || Number(value) > 2147483647,
            )
          ) {
            setError("Enter a whole number of units from 0 to 2,147,483,647.");
            return;
          }
          const state = useCommerce.getState();
          const current = state.data.catalogue.products.find(
            (item) => item.slug === product.slug,
          );
          if (!current) {
            setError("This product is no longer in the catalogue.");
            return;
          }
          const combinations = current.combinations?.map((variant) =>
            quantities[variant.id] === undefined
              ? variant
              : { ...variant, stock: Number(quantities[variant.id]) },
          );
          const products = state.data.catalogue.products.map((item) =>
            item === current ? { ...item, combinations } : item,
          );
          if (
            await state.commit(
              {
                ...state.data,
                catalogue: { ...state.data.catalogue, products },
              },
              revision.current,
            )
          )
            onClose();
          else setError(useCommerce.getState().error);
        }}
      >
        <div className="admin-section-head workspace-dialog-heading">
          <h2>Inventory</h2>
          <button
            type="button"
            className="icon-button"
            aria-label="Close inventory"
            onClick={close}
          >
            ×
          </button>
        </div>
        <div className="admin-section-head workspace-stock-summary">
          <strong>{product.name}</strong>
          <span className="admin-badge">
            {total} {total === 1 ? "unit" : "units"}
          </span>
        </div>
        {primary && (
          <VariantCards
            product={preview}
            selected={group?.name ?? ""}
            onSelect={setSelected}
            inventory
          />
        )}
        {group && (
          <section className="workspace-stock-list">
            <h3>{group.name || "Available stock"}</h3>
            {group.variants.map((variant) => {
              const name =
                (initial.attributes ?? [])
                  .filter((attribute) => attribute !== primary)
                  .map((attribute) => variant.values[attribute.id])
                  .join(" / ") || "One size";
              return (
                <label key={variant.id}>
                  <span>
                    {name}
                    {!variant.enabled && " · Hidden"}
                  </span>
                  <input
                    type="number"
                    min="0"
                    max="2147483647"
                    step="1"
                    required
                    aria-label={`Available units for ${name}`}
                    value={quantities[variant.id] ?? variant.stock}
                    onChange={(event) => {
                      const value = event.target.value;
                      setQuantities((current) => ({
                        ...current,
                        [variant.id]: value,
                      }));
                      setError("");
                    }}
                  />
                </label>
              );
            })}
          </section>
        )}
        {error && (
          <p className="commerce-alert workspace-feedback" role="alert">
            {error}
          </p>
        )}
        <div className="workspace-footer">
          <button type="button" className="admin-button" onClick={close}>
            Cancel
          </button>
          <button
            type="submit"
            className="admin-button primary"
            disabled={saving || !Object.keys(quantities).length}
          >
            {saving ? "Saving…" : "Save stock"}
          </button>
        </div>
      </form>
    </Overlay>
  );
}
