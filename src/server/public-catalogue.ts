import "server-only";
import { cache } from "react";
import { initialStore, type StoreState } from "@/data/store";
import { connected, rpc } from "./supabase";

export const publicCatalogue = cache(async (): Promise<StoreState> => {
  const catalogue = connected()
    ? (
        (await rpc("md_snapshot", { include_private: false })) as {
          data: { catalogue: StoreState };
        }
      ).data.catalogue
    : initialStore;

  const categories = catalogue.categories.filter(
    (category) => !category.archived,
  );
  const products = catalogue.products.filter(
    (product) =>
      product.published &&
      !product.archived &&
      categories.some((category) => category.id === product.category),
  );
  return { ...catalogue, categories, products };
});
