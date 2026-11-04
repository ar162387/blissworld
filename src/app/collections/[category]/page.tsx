import { CollectionRoute } from "@/components/commerce/ProductRoute";
export const metadata = { title: "Collection" };
export default async function CollectionPage({
  params,
}: {
  params: Promise<{ category: string }>;
}) {
  const { category } = await params;
  return (
    <main id="main">
      <CollectionRoute id={category} />
    </main>
  );
}
