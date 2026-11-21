"use client";
import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useCommerce } from "@/lib/demo-store";
import { label, unitPrice, type Discount, type Order } from "@/lib/commerce";
import { slugify, type StoreCategory, type StoreProduct } from "@/data/store";
import { money } from "@/data/pricing";
import { MediaImage } from "./Shared";
import { Photos, ProductEditor } from "./ProductEditor";
import { Overlay } from "./Overlay";
import { OwnerPassword } from "./OwnerGate";
import { OwnerAccount } from "./OwnerAccount";
const navigation = [
  ["Dashboard", "◫"],
  ["Products", "◇"],
  ["Categories", "▦"],
  ["Inventory", "▤"],
  ["Discounts", "%"],
  ["Orders", "▣"],
  ["Settings", "⚙"],
];
export function Admin() {
  const ready = useCommerce((s) => s.ready),
    error = useCommerce((s) => s.error),
    notice = useCommerce((s) => s.notice),
    connected = useCommerce((s) => s.connected),
    saving = useCommerce((s) => s.saving),
    data = useCommerce((s) => s.data);
  const [tab, setTab] = useState("Dashboard"),
    [menu, setMenu] = useState(false),
    [discountTarget, setDiscountTarget] = useState(""),
    [editor, setEditor] = useState<StoreProduct | null>(null);
  useEffect(() => {
    document.body.classList.add("admin-mode");
    return () => document.body.classList.remove("admin-mode");
  }, []);
  if (!ready) return <div className="empty-state">Opening your workspace…</div>;
  return (
    <div className="admin-shell">
      <aside className={`admin-sidebar ${menu ? "menu-open" : ""}`}>
        <Link href="/" className="admin-brand">
          <img src="/images/marvdeluxe-monogram.webp" alt="" />
          <span>
            {data.settings.name}
            <small>OWNER WORKSPACE</small>
          </span>
        </Link>
        <button
          className="admin-menu-toggle admin-button"
          aria-expanded={menu}
          onClick={() => setMenu(!menu)}
        >
          Workspace menu ☰
        </button>
        <nav aria-label="Owner workspace">
          {navigation.map(([name, icon]) => (
            <button
              key={name}
              aria-current={tab === name ? "page" : undefined}
              className={tab === name ? "active" : ""}
              onClick={async () => {
                if (
                  editor &&
                  !confirm(
                    "Leave the product editor? Unsaved changes will be discarded.",
                  )
                )
                  return;
                setEditor(null);
                setDiscountTarget("");
                setTab(name);
                setMenu(false);
              }}
            >
              <span>{icon}</span>
              {name}
              {name === "Orders" && (
                <small>
                  {data.orders.filter((o) => o.status === "Processing").length}
                </small>
              )}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <p>
            <span className="demo-dot" />{" "}
            {connected ? "Connected store" : "Frontend preview"}
          </p>
          <small>
            {connected
              ? "Inventory shared across the store."
              : "Saved in this browser."}
            <br />
            Your world, beautifully managed.
          </small>
          <Link href="/" className="admin-button">
            Visit storefront ↗
          </Link>
        </div>
      </aside>
      <div className="admin-main">
        <header className="admin-topbar">
          <span>
            MARVDELUXE <span>/</span> {tab}
          </span>
          <div>
            <span className="admin-demo-label">
              {connected ? "LIVE STORE" : "LOCAL PREVIEW"}
            </span>
            {connected && (
              <OwnerAccount
                onSettings={() => {
                  setTab("Settings");
                  setMenu(false);
                }}
              />
            )}
          </div>
        </header>
        <div
          className={`admin-content ${tab === "Products" ? "admin-products-content" : ""}`}
        >
          {saving && (
            <p className="sync-status" role="status">
              Saving changes to the store…
            </p>
          )}
          {error && (
            <p role="alert" className="commerce-alert">
              {error}
            </p>
          )}
          {notice && (
            <p role="status" className="commerce-notice">
              {notice}
            </p>
          )}
          {!editor && tab !== "Products" && (
            <div className="admin-page-heading">
              <div>
                <p className="eyebrow">A LITTLE MORE CONTROL</p>
                <h1>{tab === "Dashboard" ? "Your world at a glance." : tab}</h1>
                <p>
                  {
                    (
                      {
                        Dashboard:
                          "A thoughtful overview of your everyday business.",
                        Categories: "Create collections that tell your story.",
                        Inventory:
                          "The right stock, down to the very last variation.",
                        Discounts: "Little offers. Lovely possibilities.",
                        Orders: "From the first click to their doorstep.",
                        Settings: "The details that make this store yours.",
                      } as Record<string, string>
                    )[tab]
                  }
                </p>
              </div>
              {tab === "Dashboard" && (
                <button
                  className="admin-button primary"
                  onClick={() => setTab("Products")}
                >
                  Manage products ↗
                </button>
              )}
            </div>
          )}
          {tab === "Dashboard" && <Dashboard />}
          {tab === "Products" && (
            <Products
              onEdit={setEditor}
              onDiscount={(p) => {
                setDiscountTarget(p.slug);
                setTab("Discounts");
              }}
            />
          )}
          {editor && (
            <Overlay
              title="Product editor"
              onClose={() => {
                if (confirm("Discard unsaved product changes?"))
                  setEditor(null);
              }}
            >
              <ProductEditor
                key={editor.slug || "new"}
                initial={editor}
                onClose={() => setEditor(null)}
                onSaved={() => setEditor(null)}
              />
            </Overlay>
          )}
          {tab === "Categories" && <Categories />}
          {tab === "Inventory" && (
            <Inventory
              onEdit={setEditor}
              onDiscount={(p) => {
                setDiscountTarget(p.slug);
                setTab("Discounts");
              }}
            />
          )}
          {tab === "Discounts" && (
            <Discounts key={discountTarget} productId={discountTarget} />
          )}
          {tab === "Orders" && <Orders />}
          {tab === "Settings" && <Settings />}
        </div>
        <footer className="admin-bottom">
          MARVDELUXE OWNER WORKSPACE <span>Made for a little more bliss.</span>
        </footer>
      </div>
    </div>
  );
}
function Dashboard() {
  const connected = useCommerce((s) => s.connected);
  const data = useCommerce((s) => s.data);
  const [days, setDays] = useState(30);
  const cutoff = Date.now() - days * 86400000;
  const orders = data.orders.filter(
    (o) => Date.parse(o.created) >= cutoff && o.status !== "Cancelled",
  );
  const revenue = orders.reduce((n, o) => n + o.total, 0),
    units = orders.reduce(
      (n, o) => n + o.lines.reduce((m, l) => m + l.quantity, 0),
      0,
    );
  const low = data.catalogue.products
    .filter((p) => !p.concept && !p.archived)
    .flatMap((p) =>
      (p.combinations ?? [])
        .filter((v) => v.enabled && v.stock <= data.settings.lowStock)
        .map((v) => ({ p, v })),
    );
  const categories = new Map<string, number>(),
    products = new Map<
      string,
      { name: string; image: string; units: number; revenue: number }
    >();
  for (const o of orders)
    for (const l of o.lines) {
      categories.set(
        l.categoryName,
        (categories.get(l.categoryName) ?? 0) + l.price * l.quantity,
      );
      const prev = products.get(l.productId);
      products.set(l.productId, {
        name: l.name,
        image: l.image,
        units: (prev?.units ?? 0) + l.quantity,
        revenue: (prev?.revenue ?? 0) + l.price * l.quantity,
      });
    }
  const ranked = [...categories].sort((a, b) => b[1] - a[1]);
  const buckets = Array.from({ length: 7 }, (_, i) => {
    const start = Date.now() - days * 86400000 + (days / 7) * 86400000 * i;
    return orders
      .filter(
        (o) =>
          Date.parse(o.created) >= start &&
          Date.parse(o.created) < start + (days / 7) * 86400000,
      )
      .reduce((n, o) => n + o.total, 0);
  });
  const peak = Math.max(...buckets, 1);
  return (
    <>
      <div className="dashboard-toolbar">
        <span>
          <span className="demo-dot" /> Store orders · Shared inventory
        </span>
        <label>
          <span className="sr-only">Dashboard date range</span>
          <select
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
          >
            <option value={7}>Last 7 days</option>
            <option value={30}>Last 30 days</option>
            <option value={90}>Last 90 days</option>
          </select>
        </label>
      </div>
      <div className="metric-grid">
        {[
          [
            connected ? "Order value" : "Total revenue",
            money(revenue),
            connected
              ? "Including unpaid order requests"
              : "Including delivery",
          ],
          ["Orders", String(orders.length), "Non-cancelled orders"],
          [
            "Average order",
            money(orders.length ? Math.round(revenue / orders.length) : 0),
            "Per order",
          ],
          ["Units sold", String(units), "Across your collections"],
        ].map(([title, value, note], i) => (
          <section className={`metric-card metric-${i}`} key={title}>
            <div>
              {title}
              <span>{["↗", "▣", "◇", "▤"][i]}</span>
            </div>
            <strong>{value}</strong>
            <p>{note}</p>
          </section>
        ))}
      </div>
      <div className="dashboard-two">
        <section className="admin-card revenue-card">
          <div className="admin-section-head">
            <div>
              <h2>{connected ? "Order value overview" : "Revenue overview"}</h2>
              <p className="admin-hint">Your sales over the last {days} days</p>
            </div>
            <span className="admin-badge">GBP £</span>
          </div>
          <div className="revenue-total">
            {money(revenue)}
            <small>
              {connected ? "Payments are not enabled" : "Order revenue"}
            </small>
          </div>
          <div
            className="revenue-chart"
            role="img"
            aria-label={`Revenue across seven periods: ${buckets.map((v) => money(v)).join(", ")}`}
          >
            <div className="chart-grid-lines" />
            {buckets.map((value, i) => (
              <div className="chart-column" key={i}>
                <span className="chart-value">{money(value)}</span>
                <div
                  style={{ height: `${Math.max((value / peak) * 100, 2)}%` }}
                />
                <small>
                  {new Date(
                    Date.now() - days * 86400000 + (days / 7) * 86400000 * i,
                  ).toLocaleDateString("en-GB", {
                    day: "numeric",
                    month: "short",
                  })}
                </small>
              </div>
            ))}
          </div>
        </section>
        <section className="admin-card">
          <div className="admin-section-head">
            <h2>Top categories</h2>
            <span className="admin-badge">By product revenue</span>
          </div>
          <div className="category-ranking">
            {ranked.length ? (
              ranked.map(([name, value], i) => (
                <div key={name}>
                  <div>
                    <span>
                      <small>0{i + 1}</small>
                      {name}
                    </span>
                    <strong>{money(value)}</strong>
                  </div>
                  <div className="ranking-track">
                    <span
                      style={{
                        width: `${(value / Math.max(ranked[0][1], 1)) * 100}%`,
                      }}
                    />
                  </div>
                </div>
              ))
            ) : (
              <p className="admin-empty">No sales in this period.</p>
            )}
          </div>
          <p className="admin-hint">
            Based on order snapshots. Delivery is excluded.
          </p>
        </section>
      </div>
      <div className="dashboard-two">
        <section className="admin-card">
          <div className="admin-section-head">
            <h2>Best-selling pieces</h2>
            <span className="admin-badge">By units</span>
          </div>
          {[...products.values()]
            .sort((a, b) => b.units - a.units)
            .slice(0, 4)
            .map((p) => (
              <div className="bestseller-row" key={p.name}>
                <MediaImage src={p.image} alt={p.name} />
                <div>
                  <strong>{p.name}</strong>
                  <small>{p.units} sold</small>
                </div>
                <strong>{money(p.revenue)}</strong>
              </div>
            ))}
          {!products.size && (
            <p className="admin-empty">No products sold in this period.</p>
          )}
        </section>
        <section className="admin-card">
          <div className="admin-section-head">
            <h2>Stock needs a little love</h2>
            <span className="admin-badge warning">{low.length} variations</span>
          </div>
          {low.slice(0, 5).map(({ p, v }) => (
            <div className="stock-alert-row" key={v.id}>
              <span className={`stock-dot ${v.stock === 0 ? "empty" : ""}`} />
              <div>
                <strong>{p.name}</strong>
                <small>{label(v)}</small>
              </div>
              <span
                className={`admin-badge ${v.stock === 0 ? "danger-badge" : "warning"}`}
              >
                {v.stock === 0 ? "Out of stock" : `${v.stock} left`}
              </span>
            </div>
          ))}
          {!low.length && (
            <p className="admin-empty">Stock levels look lovely.</p>
          )}
        </section>
      </div>
      <section className="admin-card">
        <div className="admin-section-head">
          <h2>Recent orders</h2>
          <span className="admin-hint">Latest store orders</span>
        </div>
        <OrderTable
          orders={[...orders]
            .sort((a, b) => b.created.localeCompare(a.created))
            .slice(0, 5)}
        />
      </section>
    </>
  );
}
function Products({
  onEdit,
  onDiscount,
}: {
  onEdit: (p: StoreProduct) => void;
  onDiscount: (p: StoreProduct) => void;
}) {
  const data = useCommerce((s) => s.data),
    commit = useCommerce((s) => s.commit);
  const [query, setQuery] = useState(""),
    [category, setCategory] = useState(""),
    [status, setStatus] = useState("");
  const grid = useRef<HTMLUListElement>(null);
  useEffect(() => {
    function closeOnOutsideClick(event: PointerEvent) {
      const open =
        grid.current?.querySelector<HTMLDetailsElement>("details[open]");
      if (open && !open.contains(event.target as Node)) open.open = false;
    }
    document.addEventListener("pointerdown", closeOnOutsideClick);
    return () =>
      document.removeEventListener("pointerdown", closeOnOutsideClick);
  }, []);
  const categoryFilters = [
    { id: "", name: "All", image: "/images/marvdeluxe-monogram.webp" },
    ...data.catalogue.categories,
  ];
  const products = data.catalogue.products.filter(
    (p) =>
      `${p.name} ${p.slug} ${(p.combinations ?? []).map((v) => `${v.sku} ${label(v)}`).join(" ")}`
        .toLowerCase()
        .includes(query.toLowerCase()) &&
      (!category || p.category === category) &&
      (!status ||
        (status === "archived"
          ? p.archived
          : !p.archived &&
            (status === "published" ? p.published : !p.published))),
  );
  function fresh() {
    if (!data.catalogue.categories.some((c) => !c.archived)) {
      alert("Create an active category first.");
      return;
    }
    onEdit({
      slug: "",
      name: "",
      category: data.catalogue.categories.find((c) => !c.archived)!.id,
      description: "",
      image: "",
      gallery: [],
      colour: "Default",
      price: 0,
      sizes: ["One size"],
      options: [],
      published: false,
      pricingConfirmed: true,
      provenance: "supplied",
      concept: false,
      attributes: [],
      combinations: [
        {
          id: crypto.randomUUID(),
          values: {},
          sku: `MD-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
          price: 0,
          stock: 0,
          enabled: true,
          gallery: [],
        },
      ],
    });
  }
  return (
    <section className="admin-card admin-products">
      <div className="admin-section-head">
        <div>
          <h1>Products</h1>
          <p className="admin-hint">
            {data.catalogue.products.length} products
          </p>
        </div>
        <button className="admin-button primary" onClick={fresh}>
          + Add product
        </button>
      </div>
      <div
        className="product-category-filters"
        role="group"
        aria-label="Filter by category"
      >
        {categoryFilters.map((filter) => (
          <button
            key={filter.id}
            type="button"
            className="product-category-filter"
            aria-pressed={category === filter.id}
            onClick={() => setCategory(filter.id)}
          >
            <MediaImage
              src={filter.image || "/images/marvdeluxe-monogram.webp"}
              className={filter.id ? "" : "all-categories-cover"}
            />
            <span>{filter.name}</span>
          </button>
        ))}
      </div>
      <div className="admin-filters">
        <input
          aria-label="Search products"
          placeholder="Search your pieces…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <select
          aria-label="Filter status"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          <option value="">All statuses</option>
          <option value="published">Published</option>
          <option value="draft">Draft</option>
          <option value="archived">Archived</option>
        </select>
      </div>
      <ul className="admin-product-grid" ref={grid}>
        {products.map((p) => {
          const variations = p.combinations ?? [];
          const stock = variations.reduce(
            (total, variation) => total + variation.stock,
            0,
          );
          const price = variations.length
            ? Math.min(
                ...variations.map((variation) =>
                  unitPrice(p, variation, data.discounts),
                ),
              )
            : p.price;
          const categoryName = data.catalogue.categories.find(
            (c) => c.id === p.category,
          )?.name;
          return (
            <li key={p.slug} className="admin-product-tile">
              <button
                type="button"
                className="admin-product-preview"
                aria-label={`Edit ${p.name}`}
                onClick={() => onEdit(p)}
              >
                <MediaImage
                  src={p.image || "/images/marvdeluxe-monogram.webp"}
                  loading="lazy"
                />
              </button>
              <details
                className="admin-product-actions"
                name="product-actions"
                onBlur={(event) => {
                  if (
                    event.relatedTarget &&
                    !event.currentTarget.contains(event.relatedTarget)
                  )
                    event.currentTarget.open = false;
                }}
                onKeyDown={(event) => {
                  const actions = event.currentTarget;
                  if (event.key !== "Escape" || !actions.open) return;
                  event.preventDefault();
                  actions.querySelector("summary")?.focus();
                  actions.open = false;
                }}
              >
                <summary aria-label={`Actions for ${p.name}`}>⋯</summary>
                <div
                  className="admin-product-action-list"
                  onClick={(event) => {
                    if (!(event.target instanceof HTMLButtonElement)) return;
                    const actions = event.currentTarget.closest("details");
                    actions?.querySelector("summary")?.focus();
                    if (actions) actions.open = false;
                  }}
                >
                  <button
                    className="danger"
                    onClick={async () => {
                      if (
                        !confirm(
                          "Delete this product and its unused Cloudinary images?",
                        )
                      )
                        return;
                      await commit({
                        ...data,
                        catalogue: {
                          ...data.catalogue,
                          products: data.catalogue.products.filter(
                            (x) => x.slug !== p.slug,
                          ),
                        },
                        discounts: data.discounts
                          .map((d) => ({
                            ...d,
                            products: d.products.filter((id) => id !== p.slug),
                          }))
                          .filter(
                            (d) =>
                              d.target === "category" || d.products.length > 0,
                          ),
                      });
                    }}
                  >
                    Delete
                  </button>
                  <button onClick={() => onDiscount(p)}>Discount</button>
                  <button onClick={() => onEdit(p)}>Edit</button>
                  <button
                    onClick={() => {
                      const clone = structuredClone(p);
                      clone.slug = "";
                      clone.name = `${p.name} (copy)`;
                      clone.published = false;
                      clone.combinations = clone.combinations?.map((v) => ({
                        ...v,
                        id: crypto.randomUUID(),
                        sku: `${v.sku}-COPY-${crypto.randomUUID().slice(0, 4)}`,
                      }));
                      onEdit(clone);
                    }}
                  >
                    Duplicate
                  </button>
                  <button
                    onClick={() =>
                      commit({
                        ...data,
                        catalogue: {
                          ...data.catalogue,
                          products: data.catalogue.products.map((x) =>
                            x.slug === p.slug
                              ? { ...x, archived: !x.archived }
                              : x,
                          ),
                        },
                      })
                    }
                  >
                    {p.archived ? "Restore" : "Archive"}
                  </button>
                </div>
              </details>
              <div className="admin-product-details">
                <strong>{p.name}</strong>
                <small>{categoryName}</small>
                <small>
                  {variations.length}{" "}
                  {variations.length === 1 ? "variation" : "variations"}
                  {p.concept ? " · Editorial concept" : ` · ${stock} in stock`}
                </small>
                <div className="admin-product-state">
                  <span
                    className={`admin-badge ${p.archived ? "" : p.published ? "success" : "warning"}`}
                  >
                    {p.archived
                      ? "Archived"
                      : p.published
                        ? "Published"
                        : "Draft"}
                  </span>
                  <span>From {money(price)}</span>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      {!products.length && (
        <p className="admin-empty">No pieces match your filters.</p>
      )}
    </section>
  );
}
function Categories() {
  const data = useCommerce((s) => s.data),
    commit = useCommerce((s) => s.commit);
  const [draft, setDraft] = useState<StoreCategory | null>(null),
    [newCategory, setNewCategory] = useState(false),
    [reassign, setReassign] = useState("");
  const count = (id: string) =>
    data.catalogue.products.filter((p) => p.category === id).length;
  function move(index: number, offset: number) {
    const categories = [...data.catalogue.categories];
    [categories[index], categories[index + offset]] = [
      categories[index + offset],
      categories[index],
    ];
    commit({ ...data, catalogue: { ...data.catalogue, categories } });
  }
  return (
    <>
      <div className="admin-section-head">
        <h2>{data.catalogue.categories.length} collections</h2>
        <button
          className="admin-button primary"
          onClick={async () => {
            setNewCategory(true);
            setDraft({
              id: "",
              name: "",
              title: "",
              subtitle: "A LITTLE MORE BLISS",
              description: "",
              image: "",
              number: String(data.catalogue.categories.length + 1).padStart(
                2,
                "0",
              ),
              colour: "#e9ddcb",
              editorial: false,
            });
          }}
        >
          + Add category
        </button>
      </div>
      <div className="admin-category-grid">
        {data.catalogue.categories.map((c, i) => (
          <article className="admin-category" key={c.id}>
            <div style={{ background: c.colour }}>
              <MediaImage src={c.image} alt={c.name} />
              {c.archived && <span className="admin-badge">Archived</span>}
            </div>
            <section>
              <h3>{c.name}</h3>
              <p>{count(c.id)} products</p>
              <div className="row-actions">
                <button
                  className="text-link"
                  onClick={async () => {
                    setDraft(structuredClone(c));
                    setNewCategory(false);
                    setReassign("");
                  }}
                >
                  Edit
                </button>
                <button
                  aria-label={`Move ${c.name} earlier`}
                  disabled={i === 0}
                  onClick={() => move(i, -1)}
                >
                  ↑
                </button>
                <button
                  aria-label={`Move ${c.name} later`}
                  disabled={i === data.catalogue.categories.length - 1}
                  onClick={() => move(i, 1)}
                >
                  ↓
                </button>
                <button
                  className="text-link"
                  onClick={() =>
                    commit({
                      ...data,
                      catalogue: {
                        ...data.catalogue,
                        categories: data.catalogue.categories.map((x) =>
                          x.id === c.id ? { ...x, archived: !x.archived } : x,
                        ),
                      },
                    })
                  }
                >
                  {c.archived ? "Restore" : "Archive"}
                </button>
              </div>
            </section>
          </article>
        ))}
      </div>
      {draft && (
        <Overlay title="Category editor" onClose={() => setDraft(null)}>
          <form
            className="admin-card category-editor"
            onSubmit={async (e) => {
              e.preventDefault();
              if (!draft.image) {
                alert("Upload a category cover.");
                return;
              }
              let id = draft.id || slugify(draft.name);
              if (!id) return;
              if (newCategory) {
                let n = 2;
                const base = id;
                while (data.catalogue.categories.some((c) => c.id === id))
                  id = `${base}-${n++}`;
              }
              const category = {
                ...draft,
                id,
                title: draft.title || draft.name,
              };
              if (
                await commit({
                  ...data,
                  catalogue: {
                    ...data.catalogue,
                    categories: newCategory
                      ? [...data.catalogue.categories, category]
                      : data.catalogue.categories.map((c) =>
                          c.id === draft.id ? category : c,
                        ),
                  },
                })
              )
                setDraft(null);
            }}
          >
            <div className="admin-section-head">
              <h2>{newCategory ? "Create collection" : "Edit collection"}</h2>
              <button
                type="button"
                className="icon-button"
                aria-label="Close category editor"
                onClick={() => setDraft(null)}
              >
                ×
              </button>
            </div>
            <div className="field-grid">
              <label>
                Category name
                <input
                  required
                  value={draft.name}
                  onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                />
              </label>
              <label>
                Headline
                <input
                  value={draft.title}
                  onChange={(e) =>
                    setDraft({ ...draft, title: e.target.value })
                  }
                />
              </label>
            </div>
            <label>
              Description
              <textarea
                value={draft.description}
                onChange={(e) =>
                  setDraft({ ...draft, description: e.target.value })
                }
              />
            </label>
            <label>
              Accent colour
              <input
                type="color"
                value={draft.colour}
                onChange={(e) => setDraft({ ...draft, colour: e.target.value })}
              />
            </label>
            <Photos
              title="Category cover"
              images={draft.image ? [draft.image] : []}
              onChange={(images) =>
                setDraft({
                  ...draft,
                  image: images.at(-1) ?? "",
                  editorial: false,
                })
              }
            />
            <button className="admin-button primary" type="submit">
              Save category
            </button>
            {!newCategory && (
              <div className="delete-category">
                <h3>Delete collection</h3>
                {count(draft.id) > 0 && (
                  <label>
                    Move all {count(draft.id)} products to
                    <select
                      value={reassign}
                      onChange={(e) => setReassign(e.target.value)}
                    >
                      <option value="">Choose destination</option>
                      {data.catalogue.categories
                        .filter((c) => c.id !== draft.id && !c.archived)
                        .map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                    </select>
                  </label>
                )}
                <button
                  type="button"
                  className="admin-button danger"
                  disabled={count(draft.id) > 0 && !reassign}
                  onClick={async () => {
                    if (
                      !confirm(
                        "Delete this category? Its products will be moved to the selected destination.",
                      )
                    )
                      return;
                    const catalogue = {
                      ...data.catalogue,
                      categories: data.catalogue.categories.filter(
                        (c) => c.id !== draft.id,
                      ),
                      products: data.catalogue.products.map((p) =>
                        p.category === draft.id
                          ? { ...p, category: reassign }
                          : p,
                      ),
                    };
                    if (
                      await commit({
                        ...data,
                        catalogue,
                        discounts: data.discounts.filter(
                          (d) =>
                            d.target !== "category" || d.category !== draft.id,
                        ),
                      })
                    )
                      setDraft(null);
                  }}
                >
                  Delete category
                </button>
              </div>
            )}
          </form>
        </Overlay>
      )}
    </>
  );
}
function Inventory({
  onEdit,
  onDiscount,
}: {
  onEdit: (p: StoreProduct) => void;
  onDiscount: (p: StoreProduct) => void;
}) {
  const data = useCommerce((s) => s.data),
    commit = useCommerce((s) => s.commit);
  const [query, setQuery] = useState(""),
    [status, setStatus] = useState(""),
    [category, setCategory] = useState("");
  const rows = data.catalogue.products
    .filter(
      (p) =>
        !p.concept && !p.archived && (!category || p.category === category),
    )
    .flatMap((p) => (p.combinations ?? []).map((v) => ({ p, v })))
    .filter(
      ({ p, v }) =>
        `${p.name} ${label(v)} ${v.sku}`
          .toLowerCase()
          .includes(query.toLowerCase()) &&
        (!status ||
          (status === "out"
            ? v.stock === 0
            : v.stock > 0 && v.stock <= data.settings.lowStock)),
    );
  return (
    <section className="admin-card">
      <div className="admin-section-head">
        <h2>Stock by variation</h2>
        <span className="admin-badge">Inventory</span>
      </div>
      <div className="admin-filters">
        <select
          aria-label="Inventory category"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        >
          <option value="">All categories</option>
          {data.catalogue.categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <input
          aria-label="Search inventory"
          placeholder="Search product, combination, or SKU…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <select
          aria-label="Stock status"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          <option value="">All stock</option>
          <option value="low">Low stock</option>
          <option value="out">Out of stock</option>
        </select>
      </div>
      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Product / variation</th>
              <th>SKU</th>
              <th>Status</th>
              <th>Available units</th>
              <th>Manage</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ p, v }) => (
              <tr key={v.id}>
                <td>
                  <strong>{p.name}</strong>
                  <small className="block-muted">{label(v)}</small>
                </td>
                <td>{v.sku}</td>
                <td>
                  <span
                    className={`admin-badge ${v.stock === 0 ? "danger-badge" : v.stock <= data.settings.lowStock ? "warning" : "success"}`}
                  >
                    {!v.enabled
                      ? "Disabled"
                      : v.stock === 0
                        ? "Out of stock"
                        : v.stock <= data.settings.lowStock
                          ? "Low stock"
                          : "In stock"}
                  </span>
                </td>
                <td>
                  <input
                    className="stock-input"
                    aria-label={`Stock ${p.name} ${label(v)}`}
                    key={`${v.id}-${v.stock}`}
                    type="number"
                    min="0"
                    step="1"
                    defaultValue={v.stock}
                    onBlur={(e) => {
                      const stock = Number(e.target.value);
                      if (
                        !Number.isSafeInteger(stock) ||
                        stock < 0 ||
                        stock === v.stock
                      ) {
                        e.target.value = String(v.stock);
                        return;
                      }
                      commit({
                        ...data,
                        catalogue: {
                          ...data.catalogue,
                          products: data.catalogue.products.map((x) =>
                            x.slug === p.slug
                              ? {
                                  ...x,
                                  combinations: x.combinations!.map((y) =>
                                    y.id === v.id ? { ...y, stock } : y,
                                  ),
                                }
                              : x,
                          ),
                        },
                      });
                    }}
                  />
                </td>
                <td>
                  <div className="row-actions">
                    <button className="text-link" onClick={() => onEdit(p)}>
                      Edit product
                    </button>
                    <button className="text-link" onClick={() => onDiscount(p)}>
                      Discount
                    </button>
                    <a
                      className="text-link"
                      href={`/products/${p.slug}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      View
                    </a>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!rows.length && (
        <p className="admin-empty">No inventory matches your filters.</p>
      )}
    </section>
  );
}
function Discounts({ productId = "" }: { productId?: string }) {
  const data = useCommerce((s) => s.data),
    commit = useCommerce((s) => s.commit);
  const [draft, setDraft] = useState<Discount | null>(() =>
    productId
      ? {
          id: crypto.randomUUID(),
          name: "",
          kind: "percent",
          value: 10,
          target: "products",
          category:
            data.catalogue.products.find((p) => p.slug === productId)
              ?.category || "",
          products: [productId],
          enabled: true,
        }
      : null,
  );
  const targetProducts = draft
    ? data.catalogue.products.filter(
        (p) =>
          !p.concept &&
          (draft.target === "category"
            ? p.category === draft.category
            : draft.products.includes(p.slug)),
      )
    : [];
  return (
    <>
      <div className="admin-section-head">
        <p className="admin-hint">
          The best offer wins. Discounts never stack.
        </p>
        <button
          className="admin-button primary"
          onClick={() =>
            setDraft({
              id: crypto.randomUUID(),
              name: "",
              kind: "percent",
              value: 10,
              target: "category",
              category: data.catalogue.categories[0]?.id ?? "",
              products: [],
              enabled: true,
            })
          }
        >
          + Create discount
        </button>
      </div>
      <div className="discount-grid">
        {data.discounts.map((d) => (
          <article className="admin-card discount-card" key={d.id}>
            <div className="admin-section-head">
              <span className="discount-icon">
                {d.kind === "percent" ? "%" : "£"}
              </span>
              <span className={`admin-badge ${d.enabled ? "success" : ""}`}>
                {d.enabled ? "Active" : "Paused"}
              </span>
            </div>
            <h2>{d.name}</h2>
            <strong className="discount-amount">
              {d.kind === "percent" ? `${d.value}%` : money(d.value)} off
            </strong>
            <p>
              {d.target === "category"
                ? data.catalogue.categories.find((c) => c.id === d.category)
                    ?.name
                : `${d.products.length} selected products`}
            </p>
            <div className="row-actions">
              <button
                className="text-link"
                onClick={() => setDraft(structuredClone(d))}
              >
                Edit
              </button>
              <button
                className="text-link"
                onClick={() =>
                  commit({
                    ...data,
                    discounts: data.discounts.map((x) =>
                      x.id === d.id ? { ...x, enabled: !x.enabled } : x,
                    ),
                  })
                }
              >
                {d.enabled ? "Pause" : "Enable"}
              </button>
              <button
                className="text-link danger"
                onClick={async () => {
                  if (confirm("Delete this discount?"))
                    commit({
                      ...data,
                      discounts: data.discounts.filter((x) => x.id !== d.id),
                    });
                }}
              >
                Delete
              </button>
            </div>
          </article>
        ))}
      </div>
      {!data.discounts.length && (
        <div className="admin-card admin-empty">
          <h2>A little incentive goes a long way.</h2>
          <p>Create an offer for a category or hand-pick your products.</p>
        </div>
      )}
      {draft && (
        <Overlay title="Discount editor" onClose={() => setDraft(null)}>
          <form
            className="admin-card discount-editor"
            onSubmit={async (e) => {
              e.preventDefault();
              if (
                await commit({
                  ...data,
                  discounts: [
                    ...data.discounts.filter((d) => d.id !== draft.id),
                    draft,
                  ],
                })
              )
                setDraft(null);
            }}
          >
            <div className="admin-section-head">
              <h2>Design your offer</h2>
              <button
                type="button"
                className="icon-button"
                aria-label="Close discount editor"
                onClick={() => setDraft(null)}
              >
                ×
              </button>
            </div>
            <label>
              Offer name
              <input
                required
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                placeholder="A little seasonal bliss"
              />
            </label>
            <div className="field-grid">
              <label>
                Discount type
                <select
                  value={draft.kind}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      kind: e.target.value as Discount["kind"],
                      value: 10,
                    })
                  }
                >
                  <option value="percent">Percentage</option>
                  <option value="fixed">Fixed amount (£)</option>
                </select>
              </label>
              <label>
                {draft.kind === "percent" ? "Percentage off" : "Amount off (£)"}
                <input
                  type="number"
                  min={draft.kind === "percent" ? 0.01 : 0.01}
                  max={draft.kind === "percent" ? 100 : undefined}
                  step="0.01"
                  required
                  value={
                    draft.kind === "percent" ? draft.value : draft.value / 100
                  }
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      value:
                        draft.kind === "percent"
                          ? Number(e.target.value)
                          : Math.round(Number(e.target.value) * 100),
                    })
                  }
                />
              </label>
            </div>
            <label>
              Apply to
              <select
                value={draft.target}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    target: e.target.value as Discount["target"],
                  })
                }
              >
                <option value="category">Entire category</option>
                <option value="products">Selected products</option>
              </select>
            </label>
            {draft.target === "category" ? (
              <label>
                Category
                <select
                  value={draft.category}
                  onChange={(e) =>
                    setDraft({ ...draft, category: e.target.value })
                  }
                >
                  {data.catalogue.categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <div className="discount-picks">
                {data.catalogue.categories.map((c) => (
                  <fieldset key={c.id}>
                    <legend>{c.name}</legend>
                    {data.catalogue.products
                      .filter((p) => p.category === c.id && !p.concept)
                      .map((p) => (
                        <label className="admin-check" key={p.slug}>
                          <input
                            type="checkbox"
                            checked={draft.products.includes(p.slug)}
                            onChange={(e) =>
                              setDraft({
                                ...draft,
                                products: e.target.checked
                                  ? [...draft.products, p.slug]
                                  : draft.products.filter(
                                      (id) => id !== p.slug,
                                    ),
                              })
                            }
                          />
                          {p.name}
                        </label>
                      ))}
                  </fieldset>
                ))}
              </div>
            )}
            <label className="admin-check">
              <input
                type="checkbox"
                checked={draft.enabled}
                onChange={(e) =>
                  setDraft({ ...draft, enabled: e.target.checked })
                }
              />{" "}
              Offer enabled
            </label>
            <div className="discount-preview">
              <h3>Price preview</h3>
              {targetProducts.slice(0, 4).map((p) => {
                const v = p.combinations![0];
                const current = unitPrice(p, v, [
                  ...data.discounts.filter((d) => d.id !== draft.id),
                  draft,
                ]);
                return (
                  <p key={p.slug}>
                    <span>
                      {p.name} · {label(v)}
                    </span>
                    <span>
                      <del>{money(v.price)}</del>{" "}
                      <strong>{money(current)}</strong>
                    </span>
                  </p>
                );
              })}
              {!targetProducts.length && (
                <p>Select products to preview prices.</p>
              )}
              <small>
                Includes existing sale prices and active offers. Lowest price
                wins.
              </small>
            </div>
            <button className="admin-button primary" type="submit">
              Save discount
            </button>
          </form>
        </Overlay>
      )}
    </>
  );
}
function OrderTable({
  orders,
  onSelect,
}: {
  orders: Order[];
  onSelect?: (o: Order) => void;
}) {
  return (
    <div className="admin-table-wrap">
      <table className="admin-table">
        <thead>
          <tr>
            <th>Order</th>
            <th>Customer</th>
            <th>Date</th>
            <th>Status</th>
            <th>Total</th>
          </tr>
        </thead>
        <tbody>
          {orders.map((o) => (
            <tr key={o.id}>
              <td>
                {onSelect ? (
                  <button className="text-link" onClick={() => onSelect(o)}>
                    {o.id}
                  </button>
                ) : (
                  <strong>{o.id}</strong>
                )}
                <small className="block-muted">
                  {o.sample ? "Sample order" : "Store order"}
                </small>
              </td>
              <td>{o.customer.name}</td>
              <td>{new Date(o.created).toLocaleDateString("en-GB")}</td>
              <td>
                <span
                  className={`admin-badge ${o.status === "Delivered" ? "success" : o.status === "Cancelled" ? "danger-badge" : "warning"}`}
                >
                  {o.status}
                </span>
              </td>
              <td>
                <strong>{money(o.total)}</strong>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {!orders.length && <p className="admin-empty">No orders in this view.</p>}
    </div>
  );
}
function Orders() {
  const data = useCommerce((s) => s.data),
    orderStatus = useCommerce((s) => s.orderStatus);
  const [status, setStatus] = useState(""),
    [query, setQuery] = useState(""),
    [selected, setSelected] = useState("");
  const orders = data.orders.filter(
    (o) =>
      (!status || o.status === status) &&
      `${o.id} ${o.customer.name}`.toLowerCase().includes(query.toLowerCase()),
  );
  const o = data.orders.find((o) => o.id === selected);
  return (
    <>
      <section className="admin-card">
        <div className="admin-filters">
          <input
            aria-label="Search orders"
            placeholder="Search order or customer…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <select
            aria-label="Order status"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="">All statuses</option>
            {["Processing", "Shipped", "Delivered", "Cancelled"].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </div>
        <OrderTable orders={orders} onSelect={(o) => setSelected(o.id)} />
      </section>
      {o && (
        <Overlay title="Order details" onClose={() => setSelected("")}>
          <section className="admin-card order-detail">
            <div className="admin-section-head">
              <div>
                <h2>{o.id}</h2>
                <p className="admin-hint">
                  {o.sample ? "Illustrative sample order" : "Store order"} ·
                  Payment not collected online
                </p>
              </div>
              <button
                className="icon-button"
                aria-label="Close order"
                onClick={() => setSelected("")}
              >
                ×
              </button>
            </div>
            <div className="field-grid">
              <div>
                <h3>Delivery details</h3>
                <p>
                  {o.customer.name}
                  <br />
                  {o.customer.email}
                  <br />
                  {o.customer.address}
                  <br />
                  {o.customer.city}, {o.customer.postcode}
                  <br />
                  {o.customer.country}
                </p>
              </div>
              <label>
                Order status
                <select
                  value={o.status}
                  disabled={o.status === "Cancelled"}
                  onChange={(e) => {
                    const status = e.target.value as Order["status"];
                    if (
                      status === "Cancelled" &&
                      !confirm(
                        "Cancel this order? Its stock will be restored once.",
                      )
                    )
                      return;
                    orderStatus(o.id, status);
                  }}
                >
                  {["Processing", "Shipped", "Delivered", "Cancelled"].map(
                    (s) => (
                      <option key={s}>{s}</option>
                    ),
                  )}
                </select>
                {o.status === "Cancelled" && (
                  <small>Cancelled orders cannot be reopened.</small>
                )}
              </label>
            </div>
            {o.lines.map((l) => (
              <div
                className="checkout-line"
                key={`${l.productId}:${l.variantId}`}
              >
                <MediaImage src={l.image} alt={l.name} />
                <div>
                  <h3>{l.name}</h3>
                  <p>
                    {l.attributes} · Qty {l.quantity}
                  </p>
                  <small>{l.sku}</small>
                </div>
                <strong>{money(l.price * l.quantity)}</strong>
              </div>
            ))}
            <div className="cart-summary">
              <p>
                <span>Subtotal</span>
                <strong>{money(o.subtotal)}</strong>
              </p>
              <p>
                <span>Delivery</span>
                <strong>{money(o.delivery)}</strong>
              </p>
              <p className="cart-total">
                <span>Total</span>
                <strong>{money(o.total)}</strong>
              </p>
            </div>
          </section>
        </Overlay>
      )}
    </>
  );
}
function Settings() {
  const data = useCommerce((s) => s.data),
    commit = useCommerce((s) => s.commit),
    exportDemo = useCommerce((s) => s.exportDemo),
    importDemo = useCommerce((s) => s.importDemo),
    reset = useCommerce((s) => s.reset);
  const [draft, setDraft] = useState(() => ({ ...data.settings })),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  return (
    <div className="settings-grid">
      <form
        className="admin-card"
        onSubmit={async (e) => {
          e.preventDefault();
          if (await commit({ ...data, settings: draft }))
            setMessage("Store settings saved.");
        }}
      >
        <h2>Your store, your details</h2>
        <label>
          Store name
          <input
            required
            value={draft.name}
            onChange={(e) => setDraft({ ...draft, name: e.target.value })}
          />
        </label>
        <label>
          Description
          <textarea
            value={draft.description}
            onChange={(e) =>
              setDraft({ ...draft, description: e.target.value })
            }
          />
        </label>
        <label>
          Currency
          <input value="GBP — British Pound (£)" readOnly />
        </label>
        <label>
          Low-stock alert threshold
          <input
            type="number"
            min="0"
            step="1"
            required
            value={draft.lowStock}
            onChange={(e) =>
              setDraft({ ...draft, lowStock: Number(e.target.value) })
            }
          />
        </label>
        <div className="field-grid">
          <label>
            Delivery fee (£)
            <input
              type="number"
              min="0"
              step="0.01"
              required
              value={draft.delivery / 100}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  delivery: Math.round(Number(e.target.value) * 100),
                })
              }
            />
          </label>
          <label>
            Free delivery from (£)
            <input
              type="number"
              min="0"
              step="0.01"
              placeholder="No threshold"
              value={
                draft.freeDelivery === null ? "" : draft.freeDelivery / 100
              }
              onChange={(e) =>
                setDraft({
                  ...draft,
                  freeDelivery:
                    e.target.value === ""
                      ? null
                      : Math.round(Number(e.target.value) * 100),
                })
              }
            />
          </label>
        </div>
        <button className="admin-button primary">Save settings</button>
        {message && <p role="status">{message}</p>}
      </form>
      <div>
        <OwnerPassword />
        <section className="admin-card">
          <span className="admin-badge">Connected store</span>
          <h2>A home for your work.</h2>
          <p>
            Catalogue, stock, offers and orders are stored in Supabase. Product
            photographs are compressed and delivered through Cloudinary.
          </p>
          <p>
            eBay, Shopify and Stripe connections can be added later. Inventory
            remains centrally managed here.
          </p>
          <button
            className="admin-button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await exportDemo();
              } catch {
                setMessage("Backup export failed. Please try again.");
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy ? "Preparing backup…" : "Export complete backup ↗"}
          </button>
          <label className="upload-button backup-import">
            Restore backup
            <input
              type="file"
              accept=".json,application/json"
              disabled={busy || useCommerce.getState().connected}
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (
                  !file ||
                  !confirm(
                    "Replace this browser’s catalogue, settings, cart, and orders with this backup?",
                  )
                )
                  return;
                setBusy(true);
                if (await importDemo(file))
                  setDraft({ ...useCommerce.getState().data.settings });
                setBusy(false);
              }}
            />
          </label>
        </section>
        <section
          className="admin-card reset-card"
          hidden={useCommerce.getState().connected}
        >
          <h3>Start fresh</h3>
          <p>
            Reset the catalogue, inventory, offers, settings, cart, and orders
            to the original sample demo.
          </p>
          <button
            className="admin-button danger"
            onClick={async () => {
              if (
                confirm(
                  "Reset all demo changes in this browser? Export a backup first if you want to keep your work.",
                )
              ) {
                reset();
                setDraft({ ...useCommerce.getState().data.settings });
              }
            }}
          >
            Reset demo
          </button>
        </section>
      </div>
    </div>
  );
}
