"use client";
import { StoreLink as Link } from "@/components/StoreLink";
import Image from "next/image";
import Form from "next/form";
import { usePathname, useSearchParams } from "next/navigation";
import { useStore } from "./store/StoreProvider";
import { categoryHref, hasPublishedProducts } from "@/data/store";
import { cartDetails } from "@/lib/commerce";
import "./Shopping.css";
import { useCommerce } from "@/lib/demo-store";

export function Header() {
  const count = useCommerce((s) =>
    cartDetails(s.data).reduce((n, l) => n + l.quantity, 0),
  );
  const openCart = useCommerce((s) => s.setCartOpen);
  const path = usePathname();
  const name = useCommerce((s) => s.data.settings.name);
  const params = useSearchParams();
  const { store, ready } = useStore();
  const category = path.startsWith("/collections/")
    ? decodeURIComponent(path.split("/")[2])
    : params.get("category") || "";
  const selected = store.categories.find((item) => item.id === category);
  const query = params.get("q") ?? selected?.name ?? "";
  const selectedId =
    selected?.id ??
    store.categories.find(
      (item) => item.name.toLowerCase() === query.trim().toLowerCase(),
    )?.id;
  const isResults =
    (path === "/catalogue" && !params.get("item")) ||
    path.startsWith("/collections/");
  if (path === "/studio") return null;
  return (
    <header
      className={`shopping-header ${isResults ? "shopping-header-results" : ""}`}
    >
      <div className="shopping-header-main">
        <Link className="shopping-brand" href="/" aria-label="MarvDeluxe home">
          <Image
            src="/images/marvdeluxe-monogram.webp"
            width={44}
            height={44}
            alt=""
          />
          <span>{name.toUpperCase()}</span>
        </Link>
        <Form
          className="shopping-search"
          action="/catalogue"
          role="search"
          key={`${category}:${query}`}
        >
          <label className="shopping-search-input">
            <span className="sr-only">Search products</span>
            <input
              name="q"
              type="search"
              defaultValue={query}
              placeholder="Search bags, school essentials, colours…"
            />
          </label>
          <button type="submit" aria-label="Search">
            <svg
              aria-hidden="true"
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
            >
              <circle
                cx="10.5"
                cy="10.5"
                r="6.5"
                stroke="currentColor"
                strokeWidth="1.7"
              />
              <path d="m16 16 5 5" stroke="currentColor" strokeWidth="1.7" />
            </svg>
          </button>
        </Form>
        <button
          type="button"
          data-cart-trigger
          className="shopping-help cart-trigger"
          onClick={() => openCart(true)}
          aria-label={`Open shopping bag, ${count} ${count === 1 ? "item" : "items"}`}
        >
          Bag <span className="cart-count">{count}</span>
        </button>
      </div>
      {ready && (
        <nav className="shopping-category-nav" aria-label="Shop by category">
          <Link
            href="/catalogue"
            className={path === "/catalogue" && !selectedId ? "selected" : ""}
            aria-current={
              path === "/catalogue" && !selectedId ? "page" : undefined
            }
          >
            Shop all
          </Link>
          <Link href="/community" className={path === "/community" ? "selected" : ""} aria-current={path === "/community" ? "page" : undefined}>Business Community</Link>
          {store.categories
            .filter((item) => hasPublishedProducts(store, item.id))
            .map((item) => (
              <Link
                key={item.id}
                href={categoryHref(item.id)}
                className={selectedId === item.id ? "selected" : ""}
                aria-current={selectedId === item.id ? "page" : undefined}
              >
                {item.name}
              </Link>
            ))}
        </nav>
      )}
    </header>
  );
}
