"use client";
import { defaultShipping } from "@/lib/shipping";
import { useState, useEffect, useRef } from "react";
import type { StoreProduct } from "@/data/store";
import { slugify } from "@/data/store";
import { type Combination } from "@/lib/commerce";
import {
  addColour,
  addSize,
  colourAttribute,
  loadProductPhotos,
  oneSize,
  prepareProduct,
  primaryAttribute,
  sizeAttribute,
  syncAttributes,
  variantGroups,
} from "@/lib/product-variants";
import { useCommerce } from "@/lib/demo-store";
import { uploadPhoto } from "@/lib/media";
import { VariantCards } from "./VariantCards";
import { Overlay } from "./Overlay";
import { MediaImage } from "./Shared";
export function Photos({
  images,
  onChange,
  title = "Product photographs",
  cover,
  onCover,
}: {
  images: string[];
  onChange: (images: string[]) => void;
  title?: string;
  cover?: string;
  onCover?: (image: string) => void;
}) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const addMedia = useCommerce((s) => s.addMedia);
  return (
    <div className="photo-manager">
      <div className="admin-section-head">
        <h3>{title}</h3>
        <label className="upload-button">
          {busy ? "Saving images…" : "+ Upload images"}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            disabled={busy}
            onChange={async (e) => {
              const files = [...(e.target.files ?? [])];
              e.target.value = "";
              setBusy(true);
              useCommerce.setState((s) => ({ uploading: s.uploading + 1 }));
              setError("");
              const next: string[] = [];
              try {
                for (const file of files) {
                  const result = await uploadPhoto(file);
                  addMedia(result.id, result.url);
                  next.push(result.id);
                }
              } catch (e) {
                setError(
                  e instanceof Error ? e.message : "Images could not be saved.",
                );
              } finally {
                if (next.length) onChange([...images, ...next]);
                setBusy(false);
                useCommerce.setState((s) => ({
                  uploading: Math.max(0, s.uploading - 1),
                }));
              }
            }}
          />
        </label>
      </div>
      <p className="admin-hint">
        JPG, PNG or WebP · Up to 15 MB each
        {!onCover && " · First image is the cover"}
      </p>
      {error && (
        <p role="alert" className="commerce-alert">
          {error}
        </p>
      )}
      <div className="photo-grid">
        {images.map((src, i) => (
          <div key={`${src}-${i}`}>
            <MediaImage src={src} alt={`Photograph ${i + 1}`} />
            {(onCover ? cover === src : i === 0) && (
              <span className="photo-cover">Cover</span>
            )}
            <div>
              <button
                type="button"
                disabled={i === 0 || busy}
                aria-label={`Move photograph ${i + 1} earlier`}
                onClick={() => {
                  const next = [...images];
                  [next[i], next[i - 1]] = [next[i - 1], next[i]];
                  onChange(next);
                }}
              >
                ←
              </button>
              <button
                type="button"
                disabled={i === images.length - 1 || busy}
                aria-label={`Move photograph ${i + 1} later`}
                onClick={() => {
                  const next = [...images];
                  [next[i], next[i + 1]] = [next[i + 1], next[i]];
                  onChange(next);
                }}
              >
                →
              </button>
              {onCover && cover !== src && (
                <button
                  type="button"
                  disabled={busy}
                  aria-label={`Set photograph ${i + 1} as storefront cover`}
                  onClick={() => onCover(src)}
                >
                  ★
                </button>
              )}
              <button
                type="button"
                disabled={busy}
                aria-label={`Remove photograph ${i + 1}`}
                onClick={() => onChange(images.filter((_, j) => j !== i))}
              >
                ×
              </button>
            </div>
          </div>
        ))}
      </div>
      {!images.length && (
        <p className="photo-empty">
          Upload photographs to bring this piece to life.
        </p>
      )}
    </div>
  );
}

export function ProductEditor({
  initial,
  onClose,
  onSaved,
}: {
  initial: StoreProduct;
  onClose: () => void;
  onSaved: () => void;
}) {
  const revision = useRef(useCommerce.getState().revision);
  const saving = useCommerce((s) => s.saving);
  const uploading = useCommerce((s) => s.uploading > 0);
  const categories = useCommerce((s) => s.data.catalogue.categories);
  const shipping = useCommerce((s) => s.data.settings.shipping) ?? defaultShipping;
  const [originalProfile] = useState(() => shipping.products[initial.slug] ?? "");
  const [packingProfile, setPackingProfile] = useState(originalProfile);
  const [original] = useState(() => loadProductPhotos(initial));
  const [product, setProduct] = useState(original);
  const [basePrice, setBasePrice] = useState(String(initial.price / 100));
  const [selected, setSelected] = useState("");
  const [addition, setAddition] = useState<"colour" | "size" | null>(null);
  const [names, setNames] = useState("");
  const [message, setMessage] = useState("");
  const busy = saving || uploading;
  const dirty =
    product !== original || basePrice !== String(initial.price / 100) || packingProfile !== originalProfile;
  const groups = variantGroups(product);
  const group = groups.find((item) => item.name === selected) ?? groups[0];
  const colour = colourAttribute(product);
  const size = sizeAttribute(product);
  const primary = primaryAttribute(product);
  const extraAttributes =
    product.attributes?.filter((a) => a !== size && a !== primary) ?? [];
  const groupTitle = group?.name || "Photos & sizes";
  const hasCover = groups.some((item) => item.photos.includes(product.image));
  const cover = hasCover
    ? product.image
    : groups.find((item) => item.photos.length)?.photos[0];

  function close() {
    if (!busy && (!dirty || window.confirm("Discard unsaved product changes?")))
      onClose();
  }

  useEffect(() => {
    if (!dirty) return;
    function protectDraft(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = "";
    }
    window.addEventListener("beforeunload", protectDraft);
    return () => window.removeEventListener("beforeunload", protectDraft);
  }, [dirty]);

  function update(patch: Partial<StoreProduct>) {
    setMessage("");
    setProduct((current) => ({ ...current, ...patch }));
  }

  function updatePhotos(photos: string[]) {
    update({
      combinations: product.combinations?.map((variant) =>
        group.variants.some((item) => item.id === variant.id)
          ? { ...variant, gallery: photos }
          : variant,
      ),
    });
  }

  function changeVariation(variant: Combination) {
    const isNew = !initial.combinations?.some((item) => item.id === variant.id);
    const combinations = product.combinations ?? [];
    const next =
      isNew && combinations.length > 1
        ? combinations.filter((item) => item.id !== variant.id)
        : combinations.map((item) =>
            item.id === variant.id ? { ...item, enabled: !item.enabled } : item,
          );
    setProduct(syncAttributes({ ...product, combinations: next }));
  }

  function startAddition(kind: "colour" | "size") {
    setAddition(kind);
    setNames("");
    setMessage("");
  }

  function addOption() {
    const value = names.trim();
    if (!value) {
      setMessage(
        addition === "colour"
          ? "Enter a colour name."
          : "Enter a size, for example S.",
      );
      return;
    }
    if (addition === "colour") {
      if (
        colour?.values.some(
          (item) => item.toLowerCase() === value.toLowerCase(),
        )
      ) {
        setMessage("That colour is already on this product.");
        return;
      }
      setProduct(addColour(product, value));
      setSelected(value);
    } else {
      const uniqueSizes = new Map(
        value
          .split(",")
          .map((name) => name.trim())
          .filter(Boolean)
          .map((name) => [name.toLowerCase(), name]),
      );
      const newSizes = [...uniqueSizes.values()].filter(
        (name) =>
          !group.variants.some(
            (v) =>
              (size ? v.values[size.id] : oneSize).toLowerCase() ===
              name.toLowerCase(),
          ),
      );
      if (!newSizes.length) {
        setMessage("Those sizes are already on this option.");
        return;
      }
      const replaceOneSize =
        !initial.slug ||
        group.variants.every(
          (variant) =>
            !initial.combinations?.some((saved) => saved.id === variant.id),
        );
      setProduct(addSize(product, group.name, newSizes, replaceOneSize));
    }
    setAddition(null);
    setMessage("");
  }

  async function save() {
    if (busy) return;
    setMessage("");
    const name = product.name.trim();
    if (!name || (!initial.slug && !slugify(name))) {
      setMessage("Enter a product name.");
      return;
    }
    const price = Math.round(Number(basePrice) * 100);
    if (
      !basePrice.trim() ||
      !Number.isSafeInteger(price) ||
      price < 0 ||
      price > 2147483647
    ) {
      setMessage("Enter a valid base price in pounds.");
      return;
    }

    const { data, commit } = useCommerce.getState();
    let slug = initial.slug || slugify(name);
    if (!initial.slug) {
      const base = slug;
      let suffix = 2;
      while (
        data.catalogue.products.some(
          (item) =>
            item.slug === slug ||
            item.options.some((option) => option.id === slug),
        )
      ) {
        slug = `${base}-${suffix++}`;
      }
    }
    const value = prepareProduct({
      ...product,
      slug,
      name,
      price,
      pricingConfirmed: true,
    });
    if (!value) {
      setMessage(
        "Upload at least one product photo. A photo from any colour works.",
      );
      return;
    }
    if (
      value.published &&
      !value.concept &&
      !value.combinations?.some((variant) => variant.enabled)
    ) {
      setMessage("Show at least one size or save this product as a draft.");
      return;
    }
    const products = initial.slug
      ? data.catalogue.products.map((item) =>
          item.slug === initial.slug ? value : item,
        )
      : [...data.catalogue.products, value];
    const policy = data.settings.shipping ?? defaultShipping;
    const assignments = { ...policy.products };
    const variants = { ...policy.variants };
    if (packingProfile) assignments[slug] = packingProfile;
    else delete assignments[slug];
    if (!initial.slug) delete variants[slug];
    if (
      await commit(
        {
          ...data,
          catalogue: { ...data.catalogue, products },
          settings: { ...data.settings, shipping: { ...policy, products: assignments, variants } },
        },
        revision.current,
      )
    )
      onSaved();
    else setMessage(useCommerce.getState().error);
  }

  return (
    <Overlay title="Product editor" showError={false} onClose={close}>
      <form
        className="product-editor simple-editor"
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <div className="admin-section-head workspace-dialog-heading">
          <h2>{initial.slug ? "Edit product" : "Add product"}</h2>
          <button
            type="button"
            aria-label="Close product editor"
            className="icon-button"
            disabled={busy}
            onClick={close}
          >
            ×
          </button>
        </div>
        <div className="workspace-option-heading">
          {colour ? "Colours" : primary ? primary.name : "Colours (optional)"}
        </div>
        <VariantCards
          product={product}
          selected={group?.name ?? ""}
          disabled={busy}
          onSelect={(name) => {
            setSelected(name);
            setAddition(null);
            setMessage("");
          }}
        >
          {!busy && (!primary || colour) && (
            <button
              className="product-category-filter variant-add"
              type="button"
              onClick={() => startAddition("colour")}
            >
              <span aria-hidden="true">+</span> Add colour
            </button>
          )}
        </VariantCards>
        {addition === "colour" && (
          <div className="workspace-inline-add">
            <label>
              Colour name
              <input
                autoFocus
                value={names}
                onChange={(event) => setNames(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    addOption();
                  }
                }}
              />
            </label>
            <button
              type="button"
              className="admin-button primary"
              onClick={addOption}
            >
              Add colour
            </button>
            <button
              type="button"
              className="admin-button"
              onClick={() => setAddition(null)}
            >
              Cancel
            </button>
          </div>
        )}
        <div className="editor-columns workspace-editor-columns">
          <section className="admin-card">
            <h3>Product details</h3>
            <div className="field-grid">
              <label className="workspace-wide">
                Product name
                <input
                  required
                  value={product.name}
                  onChange={(event) => update({ name: event.target.value })}
                />
              </label>
              <label>
                Category
                <select
                  value={product.category}
                  onChange={(event) => update({ category: event.target.value })}
                >
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                      {category.archived ? " (archived)" : ""}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Packing profile
                <select value={packingProfile} onChange={event => setPackingProfile(event.target.value)}>
                  <option value="">Request a quote</option>
                  {shipping.profiles.map(profile => <option key={profile.id} value={profile.id}>{profile.name}</option>)}
                </select>
              </label>
              <label>
                Base price (£)
                <input
                  required
                  type="number"
                  min="0"
                  step="0.01"
                  value={basePrice}
                  onChange={(event) => setBasePrice(event.target.value)}
                />
              </label>
              <label className="workspace-wide">
                Description
                <textarea
                  rows={3}
                  value={product.description}
                  onChange={(event) =>
                    update({ description: event.target.value })
                  }
                />
              </label>
              <label>
                Status
                <select
                  value={
                    product.archived
                      ? "archived"
                      : product.published
                        ? "published"
                        : "draft"
                  }
                  onChange={(event) =>
                    update({
                      archived: event.target.value === "archived",
                      published: event.target.value === "published",
                    })
                  }
                >
                  <option value="draft">Draft</option>
                  <option value="published">Published</option>
                  <option value="archived">Archived</option>
                </select>
              </label>
              <label className="admin-check workspace-featured">
                <input
                  type="checkbox"
                  checked={Boolean(product.featured)}
                  onChange={(event) =>
                    update({ featured: event.target.checked })
                  }
                />{" "}
                Feature on homepage
              </label>
            </div>
          </section>
          {group && (
            <section className="admin-card">
              <Photos
                key={group.name}
                title={group.name ? `Photos for ${groupTitle}` : groupTitle}
                images={group.photos}
                onChange={updatePhotos}
                cover={cover}
                onCover={(image) => update({ image })}
              />
              <div className="admin-section-head workspace-sizes-heading">
                <h3>{group.name ? `Sizes for ${group.name}` : "Sizes"}</h3>
                <button
                  type="button"
                  className="admin-button"
                  disabled={busy}
                  onClick={() => startAddition("size")}
                >
                  + Add sizes
                </button>
              </div>
              <ul className="workspace-sizes">
                {group.variants.map((variant) => {
                  const name = [
                    size ? variant.values[size.id] : oneSize,
                    ...extraAttributes.map(
                      (attribute) => variant.values[attribute.id],
                    ),
                  ].join(" / ");
                  const isNew = !initial.combinations?.some(
                    (item) => item.id === variant.id,
                  );
                  return (
                    <li key={variant.id}>
                      {name}
                      {!variant.enabled && " · Hidden"}
                      <button
                        type="button"
                        className="text-link"
                        disabled={busy}
                        aria-label={`${isNew && (product.combinations?.length ?? 0) > 1 ? "Remove" : variant.enabled ? "Hide" : "Show"} ${name}`}
                        onClick={() => changeVariation(variant)}
                      >
                        {isNew && (product.combinations?.length ?? 0) > 1
                          ? "×"
                          : variant.enabled
                            ? "Hide"
                            : "Show"}
                      </button>
                    </li>
                  );
                })}
              </ul>
              {addition === "size" && (
                <div className="workspace-inline-add">
                  <label>
                    Sizes
                    <input
                      autoFocus
                      placeholder="S, M, L"
                      value={names}
                      onChange={(event) => setNames(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") {
                          event.preventDefault();
                          addOption();
                        }
                      }}
                    />
                  </label>
                  <button
                    type="button"
                    className="admin-button primary"
                    onClick={addOption}
                  >
                    Add
                  </button>
                  <button
                    type="button"
                    className="admin-button"
                    onClick={() => setAddition(null)}
                  >
                    Cancel
                  </button>
                </div>
              )}
            </section>
          )}
        </div>
        {message && (
          <p className="commerce-alert workspace-feedback" role="alert">
            {message}
          </p>
        )}
        <div className="editor-footer">
          <button
            type="button"
            className="admin-button"
            disabled={busy}
            onClick={close}
          >
            Cancel
          </button>
          <button
            type="submit"
            className="admin-button primary"
            disabled={busy}
          >
            {saving ? "Saving…" : "Save product"}
          </button>
        </div>
      </form>
    </Overlay>
  );
}
