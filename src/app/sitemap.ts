import type { MetadataRoute } from "next";
import { categoryHref, hasPublishedProducts, itemHref } from "@/data/store";
import { publicCatalogue } from "@/server/public-catalogue";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const catalogue = await publicCatalogue();
  const paths = [
    "/",
    "/catalogue",
    "/about",
    "/contact",
    "/delivery",
    "/returns",
    "/privacy",
    "/terms",
    ...catalogue.categories
      .filter((category) => hasPublishedProducts(catalogue, category.id))
      .map((category) => categoryHref(category.id)),
    ...catalogue.products.filter((product) => !product.concept).map(itemHref),
  ];
  return paths.map((path) => ({
    url: new URL(path, "https://marvdeluxe.com").href,
  }));
}
