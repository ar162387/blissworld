"use client";
import { useSearchParams } from "next/navigation";
import { useStore } from "./StoreProvider";
import { findItem } from "@/data/store";
import { Catalogue } from "../Catalogue";
import { ProductDetail } from "../ProductDetail";
import Link from "next/link";
import { CategoryView } from "./CategoryView";
export function Storefront() {
  const params = useSearchParams();
  const { store, ready } = useStore();
  const item = params.get("item"),
    category = params.get("category");
  if (!ready) return <div className="empty-state">Opening the collection…</div>;
  const c = store.categories.find((c) => c.id === category);
  if (item) {
    const p = findItem(store, item);
    return p ? (
      <ProductDetail key={p.slug} product={p} />
    ) : (
      <div className="empty-state">
        <h1>
          {ready ? "This piece is not available." : "Opening the collection…"}
        </h1>
        <Link className="text-link" href="/catalogue">
          Explore all pieces
        </Link>
      </div>
    );
  }
  if (category && !c && ready)
    return (
      <div className="empty-state">
        <h1>This collection is not available.</h1>
        <Link className="button dark" href="/catalogue">
          Explore all pieces
        </Link>
      </div>
    );
  if (c) return <CategoryView key={c.id} id={c.id} />;
  return <Catalogue key={category ?? "all"} category={category ?? undefined} />;
}
