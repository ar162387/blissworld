"use client";
import Link from "next/link";
import { useStore } from "../store/StoreProvider";
import { findItem } from "@/data/store";
import { ProductDetail } from "../ProductDetail";
import { CategoryView } from "../store/CategoryView";
export function ProductRoute({ slug }: { slug: string }) {
  const { store, ready } = useStore();
  const product = findItem(store, slug);
  return !ready ? (
    <div className="empty-state">Opening this piece…</div>
  ) : product ? (
    <ProductDetail key={slug} product={{ ...product, slug }} />
  ) : (
    <Missing />
  );
}
export function CollectionRoute({ id }: { id: string }) {
  const { store, ready } = useStore();
  return !ready ? (
    <div className="empty-state">Opening collection…</div>
  ) : store.categories.some((c) => c.id === id) ? (
    <CategoryView id={id} />
  ) : (
    <Missing />
  );
}
function Missing() {
  return (
    <div className="empty-state">
      <h1>This item is unavailable.</h1>
      <Link href="/catalogue" className="button dark">
        Explore the collection
      </Link>
    </div>
  );
}
