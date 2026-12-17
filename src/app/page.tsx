import { FeaturedSpotlight } from "@/components/store/FeaturedSpotlight";
import { HomeMoodBoard } from "@/components/store/HomeMoodBoard";
import { ProductFAQs } from "@/components/support/ProductFAQs";

export default function Home() {
  return (
    <main id="main">
      <HomeMoodBoard />
      <FeaturedSpotlight />
      <section aria-labelledby="community-heading" style={{ background: "#172c40", color: "#fff8e8", padding: "clamp(32px, 6vw, 70px) 6%", textAlign: "center" }}>
        <p style={{ color: "#f3d58e", fontWeight: 600 }}>CHINA SOURCING &amp; GROUP BUYING</p>
        <h2 id="community-heading" style={{ fontSize: "clamp(32px, 5vw, 54px)", margin: "12px 0" }}>China Bulk Buying &amp; Importers Club</h2>
        <p style={{ maxWidth: 680, margin: "0 auto 24px" }}>Connect with business owners, source products directly from China and explore shared container shipping to the UK.</p>
        <a className="button light" style={{ background: "#e8c477", color: "#172c40", borderColor: "#e8c477" }} href="/community">Join our business community today</a>
      </section>
      <ProductFAQs />
    </main>
  );
}
