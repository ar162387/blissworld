import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CollectionRoute } from "@/components/commerce/ProductRoute";
import { categoryHref, hasPublishedProducts } from "@/data/store";
import { publicCatalogue } from "@/server/public-catalogue";

type Props = { params: Promise<{ category: string }> };

async function getCollection(id: string) {
  const catalogue = await publicCatalogue();
  const category = catalogue.categories.find((item) => item.id === id);
  if (!category) notFound();
  return { category, hasProducts: hasPublishedProducts(catalogue, id) };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { category, hasProducts } = await getCollection(
    (await params).category,
  );
  return {
    title: category.name,
    description: category.description,
    alternates: {
      canonical: `https://marvdeluxe.com${categoryHref(category.id)}`,
    },
    ...(!hasProducts && { robots: { index: false } }),
  };
}

export default async function CollectionPage({ params }: Props) {
  const { category } = await getCollection((await params).category);
  return (
    <main id="main">
      <CollectionRoute id={category.id} />
    </main>
  );
}
