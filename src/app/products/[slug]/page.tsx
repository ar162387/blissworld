import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProductRoute } from "@/components/commerce/ProductRoute";
import { findItem, itemHref } from "@/data/store";
import { publicCatalogue } from "@/server/public-catalogue";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const product = findItem(await publicCatalogue(), slug);
  if (!product) notFound();
  return {
    title: product.name,
    description: product.description,
    alternates: { canonical: `https://marvdeluxe.com${itemHref(product)}` },
    ...(product.concept && { robots: { index: false } }),
  };
}

export default async function ProductPage({ params }: Props) {
  const { slug } = await params;
  if (!findItem(await publicCatalogue(), slug)) notFound();
  return (
    <main id="main">
      <ProductRoute slug={slug} />
    </main>
  );
}
