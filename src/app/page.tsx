import { FeaturedSpotlight } from "@/components/store/FeaturedSpotlight";
import { HomeMoodBoard } from "@/components/store/HomeMoodBoard";
import { ProductFAQs } from "@/components/support/ProductFAQs";

export default function Home() {
  return (
    <main id="main">
      <HomeMoodBoard />
      <FeaturedSpotlight />
      <ProductFAQs />
    </main>
  );
}
