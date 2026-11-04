import { Suspense } from "react";
import { Storefront } from "@/components/store/Storefront";
export const metadata = { title: "The collection" };
export default function CataloguePage() {
  return (
    <main id="main">
      <Suspense
        fallback={<div className="page-intro">Opening the collection…</div>}
      >
        <Storefront />
      </Suspense>
    </main>
  );
}
