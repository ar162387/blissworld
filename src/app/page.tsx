import { FeaturedSpotlight } from "@/components/store/FeaturedSpotlight";
import { HomeMoodBoard } from "@/components/store/HomeMoodBoard";
import { ProductFAQs } from "@/components/support/ProductFAQs";

export default function Home() {
  return (
    <main id="main">
      <HomeMoodBoard />
      <FeaturedSpotlight />
      <section aria-labelledby="community-heading" style={{ background: "#172c40", color: "#fff8e8", padding: "clamp(32px, 6vw, 70px) 6%", textAlign: "center" }}>
        <p style={{ color: "#f3d58e", fontWeight: 600 }}>GLOBAL SOURCING · BRAND BUILDING · ENTREPRENEURSHIP</p>
        <h2 id="community-heading" style={{ fontSize: "clamp(32px, 5vw, 54px)", margin: "12px 0" }}>Global Importers &amp; Business Builders Club</h2>
        <p style={{ maxWidth: 680, margin: "0 auto 24px" }}>Don't just import. Build your own brand. Join fellow entrepreneurs to source globally, buy collectively and explore business partnerships.</p>
        <a className="button light" style={{ background: "#e8c477", color: "#172c40", borderColor: "#e8c477" }} href="/community">Join our business community today</a>
      </section>
      <ProductFAQs />
    </main>
  );
}
