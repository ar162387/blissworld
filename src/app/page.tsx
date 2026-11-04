import { FeaturedSpotlight } from "@/components/store/FeaturedSpotlight";
import { HomeMoodBoard } from "@/components/store/HomeMoodBoard";
export default function Home() {
  return (
    <main id="main">
      <HomeMoodBoard />
      <FeaturedSpotlight />
    </main>
  );
}
