"use client";
import { useState, useRef, useEffect, type ChangeEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { useStore } from "./StoreProvider";
import {
  initialStore,
  itemHref,
  categoryHref,
  slugify,
  validateStore,
  type StoreProduct,
  type StoreCategory,
} from "@/data/store";
import { money, pricing, fromPounds } from "@/data/pricing";
import { Price } from "./Price";

async function photo(file: File): Promise<string> {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type))
    throw new Error("Choose a JPG, PNG or WebP photograph.");
  if (file.size > 15 * 1024 * 1024)
    throw new Error("Choose a photograph smaller than 15 MB.");
  const bitmap = await createImageBitmap(file);
  const ratio = Math.min(1, 1200 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * ratio);
  canvas.height = Math.round(bitmap.height * ratio);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#f7f4ed";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL("image/jpeg", 0.82);
}
const copy = <T,>(value: T): T => JSON.parse(JSON.stringify(value));
export function CatalogueStudio() {
  const { store, ready, error, save, saving, refresh } = useStore();
  const [tab, setTab] = useState("products"),
    [query, setQuery] = useState(""),
    [draft, setDraft] = useState<StoreProduct | null>(null),
    [category, setCategory] = useState<StoreCategory | null>(null),
    [status, setStatus] = useState(""),
    [busy, setBusy] = useState(false),
    [backupText, setBackupText] = useState("");
  const tabButtons = useRef<(HTMLButtonElement | null)[]>([]);
  const [newCategory, setNewCategory] = useState(false);
  const productDirty =
    !!draft &&
    JSON.stringify(draft) !==
      JSON.stringify(store.products.find((p) => p.slug === draft.slug));
  const categoryDirty =
    !!category &&
    (newCategory ||
      JSON.stringify(category) !==
        JSON.stringify(store.categories.find((c) => c.id === category.id)));
  const dirty = productDirty || categoryDirty;
  useEffect(() => {
    if (!dirty && !busy && !saving) return;
    const beforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    const followLink = (event: MouseEvent) => {
      const anchor = (event.target as Element).closest?.("a[href]");
      if (
        !anchor ||
        event.defaultPrevented ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey ||
        event.button !== 0 ||
        anchor.getAttribute("target") === "_blank" ||
        anchor.getAttribute("href")?.startsWith("#")
      )
        return;
      if (
        busy ||
        saving ||
        !window.confirm("Leave without saving your catalogue changes?")
      ) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    window.addEventListener("beforeunload", beforeUnload);
    document.addEventListener("click", followLink, true);
    return () => {
      window.removeEventListener("beforeunload", beforeUnload);
      document.removeEventListener("click", followLink, true);
    };
  }, [dirty, busy, saving]);
  function canReplace(changed: boolean) {
    if (busy || saving) {
      setStatus("Wait for the photograph to finish uploading.");
      return false;
    }
    return (
      !changed ||
      window.confirm("Discard unsaved changes to this piece or collection?")
    );
  }
  const native = store.products.filter((p) => !p.concept);
  const assets = initialStore.products
    .filter((p) => !p.concept)
    .flatMap((p) =>
      p.options.map((o) => ({ name: `${p.name} — ${o.name}`, image: o.image })),
    );
  function freshProduct() {
    if (!canReplace(productDirty)) return;
    setStatus("");
    if (!store.categories.length) {
      setTab("categories");
      setStatus("Create a category before adding your first product.");
      return;
    }
    setDraft({
      slug: "",
      name: "",
      category: store.categories[0].id,
      description: "",
      image: assets[0].image,
      gallery: [assets[0].image],
      provenance: "supplied",
      concept: false,
      colour: "Ivory",
      featured: false,
      price: 0,
      sizes: ["One size"],
      options: [
        { id: "option-1", name: "Ivory", image: assets[0].image, price: 0 },
      ],
      published: false,
      pricingConfirmed: false,
    });
  }
  function updateProduct(patch: Partial<StoreProduct>) {
    setDraft((d) => (d ? { ...d, ...patch } : d));
  }
  function updateOption(
    i: number,
    patch: Partial<StoreProduct["options"][number]>,
  ) {
    setDraft((d) => {
      if (!d) return d;
      const options = d.options.map((o, index) =>
        index === i ? { ...o, ...patch } : o,
      );
      const first = options[0];
      return {
        ...d,
        options,
        price: first.price,
        salePrice: first.salePrice,
        colour: first.name,
        image: first.image,
        gallery: [
          first.image,
          ...d.gallery.filter((src) => src !== first.image),
        ],
      };
    });
  }
  async function upload(
    e: ChangeEvent<HTMLInputElement>,
    kind: "product" | "category" | "gallery",
    index = 0,
  ) {
    const files = [...(e.target.files ?? [])];
    if (!files.length) return;
    setBusy(true);
    setStatus("");
    try {
      const images = await Promise.all(files.map(photo));
      if (kind === "category")
        setCategory((c) =>
          c ? { ...c, image: images[0], editorial: false } : c,
        );
      else if (kind === "gallery")
        setDraft((d) =>
          d ? { ...d, gallery: [...new Set([...d.gallery, ...images])] } : d,
        );
      else updateOption(index, { image: images[0] });
      setStatus("Photograph added. Save your changes when ready.");
    } catch (e) {
      setStatus(
        e instanceof Error ? e.message : "Photograph could not be opened.",
      );
    } finally {
      setBusy(false);
      e.target.value = "";
    }
  }
  async function saveProduct(e: React.FormEvent) {
    e.preventDefault();
    if (!draft) return;
    if (
      !draft.name.trim() ||
      draft.options.some((o) => !o.name.trim()) ||
      !draft.sizes.length
    ) {
      setStatus("Add a product name, variation names and at least one size.");
      return;
    }
    let slug = draft.slug || slugify(draft.name);
    if (!slug) {
      setStatus("Use a product name with letters or numbers.");
      return;
    }
    if (!draft.slug) {
      let n = 2;
      const base = slug;
      while (
        store.products.some(
          (p) => p.slug === slug || p.options.some((o) => o.id === slug),
        )
      )
        slug = `${base}-${n++}`;
    }
    const first = draft.options[0];
    const value = {
      ...draft,
      slug,
      name: draft.name.trim(),
      image: first.image,
      colour: first.name,
      price: first.price,
      salePrice: first.salePrice,
      gallery: [...new Set([first.image, ...draft.gallery])],
    };
    const products = draft.slug
      ? store.products.map((p) => (p.slug === draft.slug ? value : p))
      : [...store.products, value];
    if (await save({ ...store, products })) {
      setDraft(value);
      setStatus(
        value.published
          ? "Product saved and visible in the store."
          : "Product saved as a draft.",
      );
    }
  }
  async function saveCategory(e: React.FormEvent) {
    e.preventDefault();
    if (!category) return;
    let id = category.id || slugify(category.name);
    if (!id) {
      setStatus("Use a category name with letters or numbers.");
      return;
    }
    if (newCategory) {
      let n = 2;
      const base = id;
      while (store.categories.some((c) => c.id === id)) id = `${base}-${n++}`;
    }
    const value = { ...category, id, title: category.title || category.name };
    if (
      await save({
        ...store,
        categories: newCategory
          ? [...store.categories, value]
          : store.categories.map((c) => (c.id === id ? value : c)),
      })
    ) {
      setCategory(value);
      setNewCategory(false);
      setStatus(
        "Category saved. It is now available in the catalogue and product editor.",
      );
    }
  }
  function exportCatalogue() {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(store, null, 2)], { type: "application/json" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "blissworld-catalogue.json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
    setStatus("Catalogue download requested. Keep the file with your backups.");
  }
  async function copyCatalogue() {
    const text = JSON.stringify(store, null, 2);
    setBackupText(text);
    try {
      await navigator.clipboard.writeText(text);
      setStatus(
        "Catalogue copied. Save it in a text file with a .json extension to restore it later.",
      );
    } catch {
      setStatus(
        "Select and copy the catalogue text below, then save it as a .json file.",
      );
    }
  }
  async function importCatalogue(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const value = JSON.parse(await file.text());
      if (!validateStore(value)) throw new Error();
      if (!canReplace(dirty)) {
        e.target.value = "";
        return;
      }
      if (await save(value)) {
        setDraft(null);
        setCategory(null);
        setStatus("Catalogue restored from your file.");
      }
    } catch {
      setStatus(
        "This file is not a valid MarvDeluxe catalogue. Your existing catalogue has been kept.",
      );
    }
    e.target.value = "";
  }
  if (!ready) return <div className="page-intro">Opening your catalogue…</div>;
  return (
    <div className="studio-shell">
      <header className="studio-heading">
        <div>
          <p className="eyebrow">MARVDELUXE / STORE MANAGEMENT</p>
          <h1>
            Catalogue <em>studio.</em>
          </h1>
          <p>
            Your collections, photographs and pricing. Beautifully organised.
          </p>
        </div>
        <Link href="/catalogue" className="button dark">
          View store ↗
        </Link>
      </header>
      <div className="owner-actions">
        <button
          className="text-link"
          onClick={async () => {
            if (!canReplace(dirty)) return;
            const response = await fetch("/api/owner/session", {
              method: "DELETE",
            });
            if (response.ok) window.location.reload();
            else
              setStatus("Sign-out could not be completed. Please try again.");
          }}
        >
          Sign out
        </button>
      </div>
      <div className="studio-summary">
        <div>
          <strong>{native.length}</strong>
          <span>products</span>
        </div>
        <div>
          <strong>{store.categories.length}</strong>
          <span>categories</span>
        </div>
        <div>
          <strong>{native.filter((p) => p.published).length}</strong>
          <span>published</span>
        </div>
        <p>
          <span className="gold-dot" />{" "}
          {saving ? "Saving…" : "Connected to the catalogue"}{" "}
          <small>
            Saved changes are available to everyone browsing this website.
          </small>
        </p>
      </div>
      <div className="studio-tabs" role="tablist" aria-label="Store management">
        {["products", "categories", "settings"].map((t, i) => (
          <button
            key={t}
            role="tab"
            id={`tab-${t}`}
            ref={(element) => {
              tabButtons.current[i] = element;
            }}
            tabIndex={tab === t ? 0 : -1}
            onKeyDown={(e) => {
              const next =
                e.key === "ArrowRight"
                  ? (i + 1) % 3
                  : e.key === "ArrowLeft"
                    ? (i + 2) % 3
                    : e.key === "Home"
                      ? 0
                      : e.key === "End"
                        ? 2
                        : -1;
              if (next < 0) return;
              e.preventDefault();
              setTab(["products", "categories", "settings"][next]);
              tabButtons.current[next]?.focus();
              setStatus("");
            }}
            aria-selected={tab === t}
            aria-controls={`studio-${t}`}
            onClick={() => {
              setTab(t);
              setStatus("");
            }}
          >
            {t[0].toUpperCase() + t.slice(1)}
          </button>
        ))}
      </div>
      {dirty && (
        <p className="studio-unsaved" role="status">
          Unsaved changes · Save your{" "}
          {productDirty && categoryDirty
            ? "product and category"
            : productDirty
              ? "product"
              : "category"}{" "}
          to update the store.
        </p>
      )}
      <p className="studio-status" role="status">
        {status}
      </p>
      {error && (
        <p className="studio-error" role="alert">
          {error}{" "}
          <button
            className="text-link"
            onClick={async () => {
              if (!canReplace(dirty)) return;
              if (await refresh()) {
                setDraft(null);
                setCategory(null);
                setStatus("Loaded the latest saved catalogue.");
              }
            }}
          >
            Reload saved catalogue
          </button>
        </p>
      )}
      {tab === "products" && (
        <div
          id="studio-products"
          role="tabpanel"
          aria-labelledby="tab-products"
          className={`studio-workspace ${draft ? "has-editor" : ""}`}
        >
          <section className="studio-list">
            <div className="studio-section-title">
              <h2>Your pieces</h2>
              <button className="button dark" onClick={freshProduct}>
                + Add product
              </button>
            </div>
            <label className="studio-search">
              <span className="sr-only">Find a product</span>
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Find a product…"
              />
            </label>
            <div className="studio-product-list">
              {native
                .filter((p) =>
                  `${p.name} ${p.options.map((o) => o.name)}`
                    .toLowerCase()
                    .includes(query.toLowerCase()),
                )
                .map((p) => (
                  <button
                    className={`studio-product-row ${draft?.slug === p.slug ? "selected" : ""}`}
                    key={p.slug}
                    onClick={() => {
                      if (!canReplace(productDirty)) return;
                      setDraft(copy(p));
                      setStatus("");
                    }}
                  >
                    <span className="studio-thumb">
                      <Image
                        src={p.image}
                        alt=""
                        fill
                        sizes="64px"
                        unoptimized={
                          p.image.startsWith("data:") ||
                          p.image.startsWith("blob:")
                        }
                      />
                    </span>
                    <span>
                      <strong>{p.name}</strong>
                      <small>
                        {
                          store.categories.find((c) => c.id === p.category)
                            ?.name
                        }{" "}
                        · {p.options.length}{" "}
                        {p.options.length === 1 ? "colour" : "colours"}
                      </small>
                    </span>
                    <span>
                      <b>{money(p.options[0].salePrice ?? p.price)}</b>
                      <small
                        className={p.published ? "published" : "draft-status"}
                      >
                        {p.published ? "Published" : "Draft"}
                      </small>
                    </span>
                  </button>
                ))}
            </div>
          </section>
          {draft && (
            <form className="studio-editor" onSubmit={saveProduct}>
              <div className="studio-section-title">
                <h2>{draft.slug ? "Edit piece" : "New piece"}</h2>
                <button
                  type="button"
                  className="text-link"
                  onClick={() => {
                    if (canReplace(productDirty)) setDraft(null);
                  }}
                >
                  Close
                </button>
              </div>
              <label>
                Product name
                <input
                  required
                  value={draft.name}
                  onChange={(e) => updateProduct({ name: e.target.value })}
                  placeholder="e.g. The Weekend Tote"
                />
              </label>
              <label>
                Category
                <select
                  value={draft.category}
                  onChange={(e) => updateProduct({ category: e.target.value })}
                >
                  {store.categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Description
                <textarea
                  rows={3}
                  value={draft.description}
                  onChange={(e) =>
                    updateProduct({ description: e.target.value })
                  }
                  placeholder="Tell the story of this piece."
                />
              </label>
              <div className="studio-section-title">
                <h3>Colours & pricing</h3>
                <button
                  type="button"
                  className="text-link"
                  onClick={() =>
                    updateProduct({
                      options: [
                        ...draft.options,
                        {
                          id: `option-${crypto.randomUUID()}`,
                          name: "New colour",
                          image: draft.image,
                          price: draft.price,
                        },
                      ],
                    })
                  }
                >
                  + Add colour
                </button>
              </div>
              {draft.options.map((o, i) => {
                const calc = pricing(o.price, o.salePrice);
                return (
                  <fieldset className="studio-variation" key={o.id}>
                    <legend>Variation {i + 1}</legend>
                    <div className="studio-variation-head">
                      <span className="studio-thumb">
                        <Image
                          src={o.image}
                          alt={o.name}
                          fill
                          sizes="70px"
                          unoptimized={
                            o.image.startsWith("data:") ||
                            o.image.startsWith("blob:")
                          }
                        />
                      </span>
                      <label>
                        Colour / variation
                        <input
                          aria-label={`Variation ${i + 1} name`}
                          required
                          value={o.name}
                          onChange={(e) =>
                            updateOption(i, { name: e.target.value })
                          }
                        />
                      </label>
                      {i > 0 && (
                        <button
                          type="button"
                          aria-label={`Remove variation ${i + 1}`}
                          onClick={() =>
                            updateProduct({
                              options: draft.options.filter((_, j) => i !== j),
                            })
                          }
                        >
                          ×
                        </button>
                      )}
                    </div>
                    <label>
                      Product photograph
                      <select
                        aria-label={`Variation ${i + 1} photograph`}
                        value={
                          assets.some((a) => a.image === o.image)
                            ? o.image
                            : "uploaded"
                        }
                        onChange={(e) =>
                          updateOption(i, { image: e.target.value })
                        }
                      >
                        {!assets.some((a) => a.image === o.image) && (
                          <option value="uploaded">Uploaded photograph</option>
                        )}
                        {assets.map((a) => (
                          <option key={a.image} value={a.image}>
                            {a.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="studio-upload">
                      Upload photograph
                      <input
                        aria-label={`Upload variation ${i + 1} photograph`}
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        disabled={busy || saving}
                        onChange={(e) => upload(e, "product", i)}
                      />
                    </label>
                    <div className="studio-pricing-fields">
                      <label>
                        Original price (£)
                        <input
                          aria-label={`Variation ${i + 1} original price`}
                          type="number"
                          min="0.01"
                          step="0.01"
                          required
                          value={
                            o.price === 0 ? "" : (o.price / 100).toString()
                          }
                          onChange={(e) =>
                            updateOption(i, {
                              price: fromPounds(e.target.value),
                            })
                          }
                        />
                      </label>
                      <label>
                        Discount (%)
                        <input
                          aria-label={`Variation ${i + 1} discount percent`}
                          type="number"
                          min="0"
                          max="100"
                          step="0.01"
                          value={
                            calc.onSale
                              ? Math.round((calc.saving / o.price) * 10000) /
                                100
                              : ""
                          }
                          onChange={(e) =>
                            updateOption(i, {
                              salePrice:
                                e.target.value === "" ||
                                Number(e.target.value) === 0
                                  ? undefined
                                  : Math.round(
                                      o.price *
                                        (1 - Number(e.target.value) / 100),
                                    ),
                            })
                          }
                        />
                      </label>
                      <label>
                        Sale price (£)
                        <input
                          aria-label={`Variation ${i + 1} sale price`}
                          type="number"
                          min="0"
                          step="0.01"
                          max={o.price / 100 - 0.01}
                          value={
                            o.salePrice === undefined
                              ? ""
                              : (o.salePrice / 100).toString()
                          }
                          placeholder="No offer"
                          onChange={(e) =>
                            updateOption(i, {
                              salePrice:
                                e.target.value === ""
                                  ? undefined
                                  : fromPounds(e.target.value),
                            })
                          }
                        />
                      </label>
                    </div>
                    <Price price={o.price} salePrice={o.salePrice} />
                    {o.salePrice !== undefined && o.salePrice >= o.price && (
                      <p className="studio-error">
                        Sale price must be lower than the original price.
                      </p>
                    )}
                  </fieldset>
                );
              })}
              <label>
                Sizes, separated by commas
                <input
                  value={draft.sizes.join(", ")}
                  onChange={(e) =>
                    updateProduct({
                      sizes: e.target.value.split(",").map((s) => s.trim()),
                    })
                  }
                  placeholder="S, M, L, XL"
                />
              </label>
              <label className="studio-upload">
                Add gallery photographs
                <input
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp"
                  disabled={busy || saving}
                  onChange={(e) => upload(e, "gallery")}
                />
              </label>
              <div className="studio-gallery">
                {draft.gallery.map((src, i) => (
                  <div key={`${i}-${src.slice(-20)}`}>
                    <Image
                      src={src}
                      alt={`Gallery photograph ${i + 1}`}
                      width={70}
                      height={70}
                      unoptimized={
                        src.startsWith("data:") || src.startsWith("blob:")
                      }
                    />
                    {src !== draft.image && (
                      <button
                        type="button"
                        aria-label={`Remove gallery photograph ${i + 1}`}
                        onClick={() =>
                          updateProduct({
                            gallery: draft.gallery.filter((_, n) => n !== i),
                          })
                        }
                      >
                        ×
                      </button>
                    )}
                  </div>
                ))}
              </div>
              <label className="studio-check">
                <input
                  type="checkbox"
                  checked={!!draft.featured}
                  onChange={(e) =>
                    updateProduct({ featured: e.target.checked })
                  }
                />{" "}
                Feature on homepage — spotlight slideshow and store edit
              </label>
              <p className="form-help">
                Choose products from any category. Published featured products
                appear automatically in the homepage slideshow.
              </p>
              <label className="studio-check">
                <input
                  type="checkbox"
                  checked={draft.pricingConfirmed}
                  onChange={(e) =>
                    updateProduct({ pricingConfirmed: e.target.checked })
                  }
                />{" "}
                Prices and available variations are confirmed
              </label>
              <label className="studio-check">
                <input
                  type="checkbox"
                  checked={draft.published}
                  onChange={(e) =>
                    updateProduct({ published: e.target.checked })
                  }
                />{" "}
                Published — visible in the store
              </label>
              <div className="studio-save">
                <button
                  className="button dark"
                  type="submit"
                  disabled={busy || saving}
                >
                  Save product
                </button>
                {draft.slug && (
                  <Link className="text-link" href={itemHref(draft)}>
                    View product ↗
                  </Link>
                )}
              </div>
            </form>
          )}
        </div>
      )}
      {tab === "categories" && (
        <div
          id="studio-categories"
          role="tabpanel"
          aria-labelledby="tab-categories"
          className="studio-workspace has-editor"
        >
          <section className="studio-list">
            <div className="studio-section-title">
              <h2>Your collections</h2>
              <button
                className="button dark"
                onClick={() => {
                  if (!canReplace(categoryDirty)) return;
                  setNewCategory(true);
                  setCategory({
                    id: "",
                    name: "",
                    number: String(store.categories.length + 1).padStart(
                      2,
                      "0",
                    ),
                    title: "",
                    subtitle: "A LITTLE MORE BLISS",
                    description: "",
                    image: assets[0].image,
                    colour: "#e9ddcb",
                    editorial: false,
                  });
                }}
              >
                + Add category
              </button>
            </div>
            {store.categories.map((c) => (
              <button
                className={`studio-product-row ${category?.id === c.id ? "selected" : ""}`}
                key={c.id}
                onClick={() => {
                  if (!canReplace(categoryDirty)) return;
                  setCategory(copy(c));
                  setNewCategory(false);
                  setStatus("");
                }}
              >
                <span className="studio-thumb">
                  <Image
                    src={c.image}
                    alt=""
                    fill
                    sizes="64px"
                    unoptimized={
                      c.image.startsWith("data:") || c.image.startsWith("blob:")
                    }
                  />
                </span>
                <span>
                  <strong>{c.name}</strong>
                  <small>
                    {native.filter((p) => p.category === c.id).length} pieces
                  </small>
                </span>
                <span>↗</span>
              </button>
            ))}
          </section>
          {category && (
            <form className="studio-editor" onSubmit={saveCategory}>
              <h2>{newCategory ? "New collection" : "Edit collection"}</h2>
              <label>
                Category name
                <input
                  required
                  value={category.name}
                  onChange={(e) =>
                    setCategory({ ...category, name: e.target.value })
                  }
                />
              </label>
              <label>
                Headline
                <input
                  value={category.title}
                  onChange={(e) =>
                    setCategory({ ...category, title: e.target.value })
                  }
                  placeholder="A headline for this collection"
                />
              </label>
              <label>
                Introduction
                <textarea
                  rows={4}
                  value={category.description}
                  onChange={(e) =>
                    setCategory({ ...category, description: e.target.value })
                  }
                />
              </label>
              <label>
                Accent colour
                <input
                  type="color"
                  value={category.colour}
                  onChange={(e) =>
                    setCategory({ ...category, colour: e.target.value })
                  }
                />
              </label>
              <label className="studio-upload">
                Upload collection photograph
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  disabled={busy || saving}
                  onChange={(e) => upload(e, "category")}
                />
              </label>
              <div
                className="studio-category-preview"
                style={{ background: category.colour }}
              >
                <Image
                  src={category.image}
                  alt={category.name || "Collection photograph"}
                  width={400}
                  height={260}
                  unoptimized={
                    category.image.startsWith("data:") ||
                    category.image.startsWith("blob:")
                  }
                />
                <h3>{category.name || "Your collection"}</h3>
              </div>
              <div className="studio-save">
                <button
                  className="button dark"
                  type="submit"
                  disabled={busy || saving}
                >
                  Save category
                </button>
                {!newCategory && (
                  <Link className="text-link" href={categoryHref(category.id)}>
                    View collection ↗
                  </Link>
                )}
              </div>
            </form>
          )}
        </div>
      )}
      {tab === "settings" && (
        <section
          id="studio-settings"
          role="tabpanel"
          aria-labelledby="tab-settings"
          className="studio-settings"
        >
          <h2>Your catalogue, connected.</h2>
          <p>
            Currency: <strong>GBP (£)</strong>. Prices are entered in pounds.
            Percentage savings are calculated from each variation’s original and
            sale prices.
          </p>
          <p>
            Your catalogue and photographs are saved in the website’s database.
            Publishing a product makes it visible to visitors. Draft products
            are only available through owner access.
          </p>
          <div className="studio-migration">
            <h3>Bring over your earlier catalogue</h3>
            <p>
              If you previously edited products on this device, you can copy
              that saved catalogue into the website’s database. This replaces
              the current catalogue.
            </p>
            <button
              className="text-link"
              onClick={async () => {
                try {
                  const raw = localStorage.getItem("blissworld.catalogue.v1");
                  if (!raw) {
                    setStatus(
                      "No earlier catalogue was found in this browser.",
                    );
                    return;
                  }
                  const value = JSON.parse(raw);
                  if (!validateStore(value)) {
                    setStatus(
                      "The earlier catalogue could not be read. Your current catalogue has been kept.",
                    );
                    return;
                  }
                  if (
                    !canReplace(dirty) ||
                    !window.confirm(
                      "Replace the website catalogue with the earlier catalogue saved in this browser?",
                    )
                  )
                    return;
                  if (await save(value)) {
                    setDraft(null);
                    setCategory(null);
                    setStatus(
                      "Your earlier catalogue is now saved in the website database.",
                    );
                  }
                } catch {
                  setStatus("The earlier catalogue could not be loaded.");
                }
              }}
            >
              Import earlier browser catalogue
            </button>
          </div>
          <div className="studio-backup">
            <div>
              <h3>Keep a copy</h3>
              <p>
                Export categories, products, prices and photographs together.
              </p>
              <button className="button dark" onClick={exportCatalogue}>
                Export catalogue
              </button>
              <button className="text-link backup-copy" onClick={copyCatalogue}>
                Copy catalogue instead
              </button>
            </div>
            <div>
              <h3>Restore a catalogue</h3>
              <p>
                Importing a catalogue file replaces the catalogue saved on this
                website.
              </p>
              <label className="studio-upload">
                Choose catalogue file
                <input
                  type="file"
                  accept="application/json,.json"
                  onChange={importCatalogue}
                />
              </label>
            </div>
          </div>
          {backupText && (
            <details className="prepared-message" open>
              <summary>Catalogue backup text</summary>
              <p>
                Save this text as a .json file. It contains your product data
                and uploaded photographs.
              </p>
              <textarea
                aria-label="Catalogue backup text"
                value={backupText}
                readOnly
                rows={8}
                onFocus={(e) => e.target.select()}
              />
            </details>
          )}
        </section>
      )}
    </div>
  );
}
