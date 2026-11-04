"use client";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams, usePathname } from "next/navigation";
import { useStore } from "./store/StoreProvider";
import { ProductCard } from "./ProductCard";
import Link from "next/link";
import "./Shopping.css";

const priceLabels: Record<string, string> = {
  under30: "Under £30",
  "30to60": "£30–£60",
  over60: "Over £60",
};
export function Catalogue({ category }: { category?: string }) {
  const { store } = useStore();
  const params = useSearchParams();
  const pathname = usePathname();
  const search = params.get("q") || "";
  const selected =
    store.categories.find((item) => item.id === category) ??
    store.categories.find(
      (item) => item.name.toLowerCase() === search.trim().toLowerCase(),
    );
  const filter = selected?.id;
  const sort = ["az", "za", "low", "high"].includes(params.get("sort") || "")
    ? params.get("sort")!
    : "curated";
  const offers = params.get("offers") === "1";
  const budget = priceLabels[params.get("price") || ""]
    ? params.get("price")!
    : "";
  const [filtersOpen, setFiltersOpen] = useState(true);
  useEffect(() => {
    const mobile = window.matchMedia("(max-width: 700px)");
    const sync = () => setFiltersOpen(!mobile.matches);
    sync();
    mobile.addEventListener("change", sync);
    return () => mobile.removeEventListener("change", sync);
  }, []);
  function update(patch: Record<string, string>) {
    const next = new URLSearchParams(window.location.search);
    for (const [key, value] of Object.entries(patch)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    window.history.replaceState(
      null,
      "",
      `${pathname}${next.size ? `?${next}` : ""}`,
    );
  }
  const visible = useMemo(() => {
    const tokens =
      selected && search.trim().toLowerCase() === selected.name.toLowerCase()
        ? []
        : search.toLowerCase().trim().split(/\s+/).filter(Boolean);
    const list = store.products.filter((product) => {
      if (
        !product.published ||
        product.concept ||
        (filter && product.category !== filter)
      )
        return false;
      const categoryName =
        store.categories.find((item) => item.id === product.category)?.name ||
        "";
      const text =
        `${product.name} ${categoryName} ${product.description} ${product.options.map((option) => option.name).join(" ")} ${(product.combinations ?? []).flatMap((v) => Object.values(v.values)).join(" ")}`.toLowerCase();
      if (!tokens.every((token) => text.includes(token))) return false;
      return product.options.some((option) => {
        if (
          offers &&
          !(option.salePrice !== undefined && option.salePrice < option.price)
        )
          return false;
        const price = (option.salePrice ?? option.price) / 100;
        return (
          !budget ||
          (budget === "under30"
            ? price < 30
            : budget === "30to60"
              ? price >= 30 && price <= 60
              : price > 60)
        );
      });
    });
    const price = (product: (typeof list)[number]) =>
      Math.min(
        ...product.options.map((option) => option.salePrice ?? option.price),
      );
    return list.sort((a, b) =>
      sort === "az"
        ? a.name.localeCompare(b.name)
        : sort === "za"
          ? b.name.localeCompare(a.name)
          : sort === "low"
            ? price(a) - price(b)
            : sort === "high"
              ? price(b) - price(a)
              : Number(!!b.featured) - Number(!!a.featured),
    );
  }, [
    store.products,
    store.categories,
    selected,
    filter,
    search,
    budget,
    offers,
    sort,
  ]);
  return (
    <section className="shop-catalogue" aria-label="Browse products">
      <details
        className="shop-filters shopping-sidebar"
        open={filtersOpen}
        onToggle={(event) => setFiltersOpen(event.currentTarget.open)}
      >
        <summary>
          Refine your search <span aria-hidden="true">＋</span>
        </summary>
        <div className="shop-filter-content">
          <div className="shop-filter-group">
            {" "}
            <label className="sidebar-sort">
              Sort by
              <select
                value={sort}
                onChange={(event) =>
                  update({
                    sort:
                      event.target.value === "curated"
                        ? ""
                        : event.target.value,
                  })
                }
              >
                <option value="curated">Featured</option>
                <option value="low">Price: low to high</option>
                <option value="high">Price: high to low</option>
                <option value="az">Name: A–Z</option>
                <option value="za">Name: Z–A</option>
              </select>
            </label>
          </div>
          <fieldset className="shop-filter-group">
            <legend>Price range</legend>
            <label>
              <input
                type="radio"
                name="price"
                checked={!budget}
                onChange={() => update({ price: "" })}
              />
              Any price
            </label>
            {Object.entries(priceLabels).map(([value, label]) => (
              <label key={value}>
                <input
                  type="radio"
                  name="price"
                  checked={budget === value}
                  onChange={() => update({ price: value })}
                />
                {label}
              </label>
            ))}
          </fieldset>
          <fieldset className="shop-filter-group">
            <legend>Offers</legend>
            <label>
              <input
                type="checkbox"
                checked={offers}
                onChange={(event) =>
                  update({ offers: event.target.checked ? "1" : "" })
                }
              />
              Show offers only
            </label>
          </fieldset>
          {(budget || offers || sort !== "curated") && (
            <button
              className="shop-clear"
              onClick={() => update({ price: "", offers: "", sort: "" })}
            >
              Clear filters
            </button>
          )}
        </div>
      </details>
      <div className="shop-results">
        <div className="shop-results-header">
          <div>
            <p className="shop-results-count" aria-live="polite">
              {visible.length} {visible.length === 1 ? "piece" : "pieces"}
              {search ? ` for “${search}”` : " to explore"}
            </p>
            <h1>
              {selected?.name ?? (search ? "Search results" : "All pieces")}
            </h1>
          </div>
        </div>
        {visible.some((product) => !product.pricingConfirmed) && (
          <p className="shopping-price-note">
            Illustrative prices · Final prices and availability to be confirmed.
          </p>
        )}
        {visible.length ? (
          <div className="masonry-products">
            {visible.map((product) => (
              <ProductCard key={product.slug} product={product} />
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <h2>No matching pieces</h2>
            <p>
              {budget || offers
                ? "Try another price range or turn off offers."
                : "Try another search or collection."}
            </p>
            {budget || offers ? (
              <button
                className="button dark"
                onClick={() => update({ price: "", offers: "" })}
              >
                Clear filters
              </button>
            ) : (
              <Link className="button dark" href="/catalogue">
                Explore all pieces
              </Link>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
