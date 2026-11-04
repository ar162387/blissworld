"use client";
import { useState, useEffect, useRef } from "react";
import type { StoreProduct } from "@/data/store";
import { slugify } from "@/data/store";
import { generateCombinations, label, type Combination } from "@/lib/commerce";
import { useCommerce } from "@/lib/demo-store";
import { uploadPhoto } from "@/lib/media";
import { money } from "@/data/pricing";
import { MediaImage } from "./Shared";
export function Photos({
  images,
  onChange,
  title = "Product photographs",
}: {
  images: string[];
  onChange: (images: string[]) => void;
  title?: string;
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
              try {
                const next = [];
                for (const file of files) {
                  const result = await uploadPhoto(file);
                  addMedia(result.id, result.url);
                  next.push(result.id);
                }
                onChange([...images, ...next]);
              } catch (e) {
                setError(
                  e instanceof Error ? e.message : "Images could not be saved.",
                );
              } finally {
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
        JPG, PNG or WebP · Up to 15 MB each · First image is the cover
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
            {i === 0 && <span className="photo-cover">Cover</span>}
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
export function normalizeProduct(p: StoreProduct): StoreProduct {
  const primary =
    p.attributes?.find((a) => a.name.toLowerCase() === "colour") ??
    p.attributes?.[0];
  const values = primary?.values ?? ["Default"];
  const options = values.map((value, i) => {
    const v = p.combinations?.find(
      (v) => !primary || v.values[primary.id] === value,
    );
    const old = p.options.find((o) => o.id === v?.optionId || o.name === value);
    return {
      id: old?.id ?? `${p.slug}-option-${i}`,
      name: value,
      image: v?.gallery[0] ?? p.gallery[0],
      gallery: v?.gallery.length ? v.gallery : p.gallery,
      price: v?.price ?? p.price,
      salePrice: v?.salePrice,
    };
  });
  const combinations = p.combinations?.map((v) => ({
    ...v,
    optionId: options.find(
      (o) => o.name === (primary ? v.values[primary.id] : "Default"),
    )?.id,
  }));
  return {
    ...p,
    options,
    combinations,
    image: p.gallery[0],
    colour: options[0].name,
    price: options[0].price,
    salePrice: options[0].salePrice,
    sizes: p.attributes?.find((a) => a.name.toLowerCase() === "size")
      ?.values ?? ["One size"],
  };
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
  const baseRevision = useRef(useCommerce.getState().revision);
  const saving = useCommerce((s) => s.saving || s.uploading > 0);
  const data = useCommerce((s) => s.data),
    commit = useCommerce((s) => s.commit);
  const [p, setP] = useState(() => structuredClone(initial)),
    [message, setMessage] = useState(""),
    [expanded, setExpanded] = useState("");
  const [saved, setSaved] = useState(false);
  const dirty = !saved && JSON.stringify(p) !== JSON.stringify(initial);
  useEffect(() => {
    if (!dirty) return;
    const beforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", beforeUnload);
    return () => window.removeEventListener("beforeunload", beforeUnload);
  }, [dirty]);
  function update(patch: Partial<StoreProduct>) {
    setSaved(false);
    setP((p) => ({ ...p, ...patch }));
  }
  function variation(id: string, patch: Partial<Combination>) {
    update({
      combinations: p.combinations!.map((v) =>
        v.id === id ? { ...v, ...patch } : v,
      ),
    });
  }
  function close() {
    if (!dirty || window.confirm("Discard unsaved product changes?")) onClose();
  }
  return (
    <form
      className="product-editor"
      onSubmit={async (e) => {
        e.preventDefault();
        setMessage("");
        let slug = p.slug || slugify(p.name);
        if (!slug || !p.gallery.length) {
          setMessage("Add a product name and at least one photograph.");
          return;
        }
        if (!initial.slug) {
          let n = 2;
          const base = slug;
          while (
            data.catalogue.products.some(
              (x) => x.slug === slug || x.options.some((o) => o.id === slug),
            )
          )
            slug = `${base}-${n++}`;
        }
        const value = normalizeProduct({
          ...p,
          slug,
          name: p.name.trim(),
          pricingConfirmed: true,
        });
        const next = {
          ...data,
          catalogue: {
            ...data.catalogue,
            products: initial.slug
              ? data.catalogue.products.map((x) =>
                  x.slug === initial.slug ? value : x,
                )
              : [...data.catalogue.products, value],
          },
        };
        if (await commit(next, baseRevision.current)) {
          setSaved(true);
          onSaved();
        } else setMessage(useCommerce.getState().error);
      }}
    >
      <div className="editor-heading">
        <div>
          <p className="eyebrow">YOUR CATALOGUE / PRODUCT</p>
          <h2>{initial.slug ? "Edit product" : "Create something lovely"}</h2>
        </div>
        <button
          type="button"
          className="icon-button"
          aria-label="Close product editor"
          onClick={close}
        >
          ×
        </button>
      </div>
      <div className="editor-columns">
        <div>
          <section className="admin-card">
            <h3>The essentials</h3>
            <label>
              Product name
              <input
                required
                value={p.name}
                onChange={(e) => update({ name: e.target.value })}
                placeholder="e.g. The Everyday Tracksuit"
              />
            </label>
            <label>
              Category
              <select
                value={p.category}
                onChange={(e) => update({ category: e.target.value })}
              >
                {data.catalogue.categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                    {c.archived ? " (archived)" : ""}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Description
              <textarea
                rows={4}
                value={p.description}
                onChange={(e) => update({ description: e.target.value })}
              />
            </label>
            <div className="field-grid">
              <label>
                Base price (£)
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  value={p.price / 100}
                  onChange={(e) => {
                    const price = Math.round(Number(e.target.value) * 100);
                    update({
                      price,
                      ...(!p.attributes?.length
                        ? {
                            combinations: p.combinations?.map((v) => ({
                              ...v,
                              price,
                            })),
                          }
                        : {}),
                    });
                  }}
                />
              </label>
              <label>
                Status
                <select
                  value={
                    p.archived
                      ? "archived"
                      : p.published
                        ? "published"
                        : "draft"
                  }
                  onChange={(e) =>
                    update({
                      archived: e.target.value === "archived",
                      published: e.target.value === "published",
                    })
                  }
                >
                  <option value="draft">Draft</option>
                  <option value="published">Published</option>
                  <option value="archived">Archived</option>
                </select>
              </label>
            </div>
            <label className="admin-check">
              <input
                type="checkbox"
                checked={!!p.featured}
                onChange={(e) => update({ featured: e.target.checked })}
              />{" "}
              Feature on homepage
            </label>
          </section>
          <section className="admin-card">
            <Photos
              images={p.gallery}
              onChange={(gallery) => update({ gallery })}
            />
          </section>
        </div>
        <section className="admin-card attribute-editor">
          <div className="admin-section-head">
            <div>
              <h3>Make it your own</h3>
              <p className="admin-hint">
                Add the attributes that describe your stock.
              </p>
            </div>
            <button
              type="button"
              className="admin-button"
              onClick={() =>
                update({
                  attributes: [
                    ...(p.attributes ?? []),
                    { id: crypto.randomUUID(), name: "", values: [] },
                  ],
                })
              }
            >
              + Attribute
            </button>
          </div>
          {p.attributes?.map((a, i) => (
            <div className="attribute-row" key={a.id}>
              <label>
                Attribute name
                <input
                  required
                  value={a.name}
                  placeholder="Colour, Size, Material…"
                  onChange={(e) =>
                    update({
                      attributes: p.attributes!.map((x, j) =>
                        j === i ? { ...x, name: e.target.value } : x,
                      ),
                    })
                  }
                />
              </label>
              <label>
                Values (comma separated)
                <input
                  key={a.id}
                  defaultValue={a.values.join(", ")}
                  placeholder="Red, Green"
                  onBlur={(e) =>
                    update({
                      attributes: p.attributes!.map((x, j) =>
                        j === i
                          ? {
                              ...x,
                              values: [
                                ...new Set(
                                  e.target.value
                                    .split(",")
                                    .map((x) => x.trim())
                                    .filter(Boolean),
                                ),
                              ],
                            }
                          : x,
                      ),
                    })
                  }
                />
              </label>
              <button
                type="button"
                className="text-link danger"
                onClick={() =>
                  update({
                    attributes: p.attributes!.filter((_, j) => j !== i),
                  })
                }
              >
                Remove
              </button>
            </div>
          ))}
          <p className="admin-hint">
            Generate combinations after changing attributes. Matching rows keep
            their price and stock. Remove combinations you do not sell.
          </p>
          <button
            type="button"
            className="admin-button primary"
            onClick={() => {
              if (
                p.attributes?.some((a) => !a.name.trim() || !a.values.length)
              ) {
                setMessage(
                  "Give each attribute a name and at least one value.",
                );
                return;
              }
              const count = (p.attributes ?? []).reduce(
                (n, a) => n * a.values.length,
                1,
              );
              if (count > 500) {
                setMessage("Use up to 500 combinations per product.");
                return;
              }
              const next = generateCombinations(
                p.attributes ?? [],
                p.combinations ?? [],
                p.price,
              );
              if (
                (p.combinations ?? []).some(
                  (v) => !next.some((n) => n.id === v.id),
                ) &&
                !confirm(
                  "Some existing combinations no longer match these attributes. Replace them with the new combinations?",
                )
              )
                return;
              update({ combinations: next });
              setMessage("Combinations updated. Remove any you do not stock.");
            }}
          >
            Generate combinations
          </button>
          <button
            type="button"
            className="text-link"
            onClick={() => {
              if (
                p.attributes?.some((a) => !a.values.length || !a.name.trim())
              ) {
                setMessage("Complete attributes first.");
                return;
              }
              const v: Combination = {
                id: crypto.randomUUID(),
                values: Object.fromEntries(
                  (p.attributes ?? []).map((a) => [a.id, a.values[0]]),
                ),
                sku: `MD-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
                price: p.price,
                stock: 0,
                enabled: true,
                gallery: [],
              };
              update({ combinations: [...(p.combinations ?? []), v] });
              setExpanded(v.id);
            }}
          >
            + Individual combination
          </button>
        </section>
      </div>
      <section className="admin-card">
        <div className="admin-section-head">
          <div>
            <h3>Variations & inventory</h3>
            <p className="admin-hint">
              Every row is an exact sellable combination. Stock is independent
              for each row.
            </p>
          </div>
          <span className="admin-badge">
            {p.combinations?.length ?? 0} variations
          </span>
        </div>
        <div className="admin-table-wrap">
          <table className="admin-table variation-table">
            <thead>
              <tr>
                <th>Combination</th>
                <th>SKU</th>
                <th>Price (£)</th>
                <th>Sale (£)</th>
                <th>Stock</th>
                <th>Enabled</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {p.combinations?.map((v) => (
                <tr key={v.id}>
                  <td>
                    <div className="variant-values">
                      {p.attributes?.map((a) => (
                        <label key={a.id}>
                          <span className="sr-only">
                            {a.name} for {v.sku}
                          </span>
                          <select
                            aria-label={`${a.name} for ${v.sku}`}
                            value={v.values[a.id] ?? ""}
                            onChange={(e) =>
                              variation(v.id, {
                                values: { ...v.values, [a.id]: e.target.value },
                              })
                            }
                          >
                            {!a.values.includes(v.values[a.id]) && (
                              <option value="">Choose {a.name}</option>
                            )}
                            {a.values.map((value) => (
                              <option key={value}>{value}</option>
                            ))}
                          </select>
                        </label>
                      ))}
                    </div>
                  </td>
                  <td>
                    <input
                      aria-label={`SKU for ${label(v)}`}
                      required
                      value={v.sku}
                      onChange={(e) => variation(v.id, { sku: e.target.value })}
                    />
                  </td>
                  <td>
                    <input
                      aria-label={`Price for ${label(v)}`}
                      type="number"
                      min="0"
                      step="0.01"
                      required
                      value={v.price / 100}
                      onChange={(e) =>
                        variation(v.id, {
                          price: Math.round(Number(e.target.value) * 100),
                        })
                      }
                    />
                  </td>
                  <td>
                    <input
                      aria-label={`Sale price for ${label(v)}`}
                      type="number"
                      min="0"
                      step="0.01"
                      value={v.salePrice === undefined ? "" : v.salePrice / 100}
                      onChange={(e) =>
                        variation(v.id, {
                          salePrice:
                            e.target.value === ""
                              ? undefined
                              : Math.round(Number(e.target.value) * 100),
                        })
                      }
                    />
                  </td>
                  <td>
                    <input
                      aria-label={`Stock for ${label(v)}`}
                      type="number"
                      min="0"
                      step="1"
                      required
                      value={v.stock}
                      onChange={(e) =>
                        variation(v.id, { stock: Number(e.target.value) })
                      }
                    />
                  </td>
                  <td>
                    <input
                      aria-label={`Enable ${label(v)}`}
                      type="checkbox"
                      checked={v.enabled}
                      onChange={(e) =>
                        variation(v.id, { enabled: e.target.checked })
                      }
                    />
                  </td>
                  <td>
                    <button
                      type="button"
                      className="text-link"
                      onClick={() => setExpanded(expanded === v.id ? "" : v.id)}
                    >
                      Photos
                    </button>
                    <button
                      type="button"
                      className="text-link danger"
                      disabled={p.combinations!.length === 1}
                      onClick={() =>
                        update({
                          combinations: p.combinations!.filter(
                            (x) => x.id !== v.id,
                          ),
                        })
                      }
                    >
                      Remove
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!p.combinations?.length && (
          <p className="admin-empty">
            Generate or add at least one combination.
          </p>
        )}
        {p.combinations
          ?.filter((v) => v.id === expanded)
          .map((v) => (
            <div className="variant-photos" key={v.id}>
              <Photos
                title={`Photographs · ${label(v)}`}
                images={v.gallery}
                onChange={(gallery) => variation(v.id, { gallery })}
              />
              <p className="admin-hint">
                Leave empty to use the product gallery.
              </p>
              <p>Price before offers: {money(v.price)}</p>
            </div>
          ))}
      </section>
      {message && (
        <p className="commerce-notice" role="status">
          {message}
        </p>
      )}
      <div className="editor-footer">
        <button type="button" className="admin-button" onClick={close}>
          Cancel
        </button>
        <button
          type="submit"
          className="admin-button primary"
          disabled={saving}
        >
          Save product
        </button>
      </div>
    </form>
  );
}
