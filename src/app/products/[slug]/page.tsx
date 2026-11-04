import { ProductRoute } from "@/components/commerce/ProductRoute";
export const metadata = { title: "Product" };
export default async function ProductPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return (
    <main id="main">
      <ProductRoute slug={slug} />
    </main>
  );
}
