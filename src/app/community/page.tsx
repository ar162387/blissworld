import type { Metadata } from "next";
import { CommunityRegistration } from "./Registration";
import styles from "./community.module.css";

export const metadata: Metadata = {
  title: "Global Importers & Business Builders Club",
  description: "Join a UK-led community for global sourcing, collective purchasing, brand building and entrepreneurship. Buy together. Build together. Grow together.",
  alternates: { canonical: "https://marvdeluxe.com/community" },
};

const opportunities = [
  ["Global sourcing & shared shipping", "Connect with other buyers, explore manufacturers and wholesale suppliers, consolidate suitable orders and share quoted shipping costs. China to the UK is our initial service focus."],
  ["Build your own brand", "Explore how to create distinctive products, develop packaging and work with manufacturers. Members with complementary skills can explore brand partnerships."],
  ["From importing to production", "Learn how businesses move from reselling to private-label products, contract manufacturing and, eventually, developing their own production capabilities."],
  ["Business partnerships", "Connect with new and established entrepreneurs, discuss ideas, share knowledge and explore collaborations with clear individual responsibilities."],
];

const markets = [
  ["China", "Manufacturing, wholesale goods and sourcing"],
  ["United States & Japan", "Vehicles, automotive products and machinery"],
  ["Turkey & Italy", "Fashion, textiles, leather goods and furniture"],
  ["India & Vietnam", "Textiles, apparel, furniture and production"],
  ["Other global markets", "New opportunities identified by our members"],
];

const roadmap = [
  ["United Kingdom", "Build the founding community, organise initial group purchasing, establish credibility and explore member-owned brands."],
  ["Nigeria", "Expand sourcing and distribution networks, and explore local manufacturing, farming, food processing and enterprise development."],
  ["Africa & the wider world", "Build relationships with local businesses, support employment and sustainable production, and explore international partnerships."],
];

export default function CommunityPage() {
  return (
    <main id="main" className={styles.page}>
      <section className={styles.hero}>
        <div className={styles.wrap}>
          <p className={styles.kicker}>Global Importers &amp; Business Builders Club</p>
          <h1>Don&apos;t just import.<br />Build your own brand.</h1>
          <p className={styles.lead}>Buy Together. Build Together. Grow Together.</p>
          <p>Connect with UK entrepreneurs and business owners. Source products globally, combine your purchasing power and explore the journey from importer to brand owner and manufacturer.</p>
          <div className={styles.actions}>
            <a href="https://chat.whatsapp.com/In5mcxOf1Db3oAs7m2gvfB" className={styles.whatsapp} target="_blank" rel="noopener noreferrer">Join our WhatsApp Community</a>
            <a href="#join" className={styles.cta}>Register your interest</a>
          </div>
          <div className={styles.routes}>
            <span>United Kingdom · Initial launch</span>
            <span>Nigeria &amp; Africa · Future expansion</span>
            <span>Global sourcing · Not limited to China</span>
          </div>
        </div>
      </section>
      <section className={styles.section} aria-labelledby="opportunities">
        <h2 id="opportunities">More than an importing community.</h2>
        <div className={styles.grid}>
          {opportunities.map(([title, body]) => (
            <article key={title} className={styles.card}><h3>{title}</h3><p>{body}</p></article>
          ))}
        </div>
      </section>
      <section className={styles.steps}>
        <div className={styles.section}>
          <h2>One global market. Many possibilities.</h2>
          <p>Our journey begins with China-to-UK sourcing, with the ambition to explore distinctive opportunities in international markets as demand and reliable partners develop.</p>
          <div className={styles.grid}>
            {markets.map(([country, focus]) => <article key={country} className={styles.card}><h3>{country}</h3><p>{focus}</p></article>)}
          </div>
        </div>
      </section>
      <section className={styles.section} aria-labelledby="vision">
        <p className={styles.kicker}>Our long-term vision</p>
        <h2 id="vision">Beyond importation. Building businesses today, creating legacies tomorrow.</h2>
        <p>We value every member's ideas. We want to bring together people who share knowledge, identify opportunities, create their own brands and establish sustainable businesses that can benefit their families and future generations.</p>
        <p>Our vision is to move from buying finished products to developing products of our own, collaborating with manufacturers and exploring local production. Over time, we aspire to explore agriculture, property education and development partnerships, alongside other viable business opportunities.</p>
        <div className={styles.grid}>
          {roadmap.map(([region, plan]) => <article key={region} className={styles.card}><h3>{region}</h3><p>{plan}</p></article>)}
        </div>
        <p>These are future ambitions, not existing factories, property investments or promises of returns. Any future joint venture would require its own feasibility, contractual and professional review; we are not accepting property or investment funds through membership registration.</p>
      </section>
      <section className={styles.steps}>
        <div className={styles.section}>
          <h2>How the club works</h2>
          <ol>
            <li><strong>Join the WhatsApp Community</strong><p>Connect directly with other entrepreneurs and explore our discussions.</p></li>
            <li><strong>Register your interest</strong><p>Introduce yourself and tell us your business goals, timeline and approximate starting budget.</p></li>
            <li><strong>Take the next step together</strong><p>Review suitable purchasing opportunities, supplier quotations, shipping and individual terms before committing to an order.</p></li>
          </ol>
          <p>Our initial ambition is to organise ten UK containers over 2027, subject to buyer demand, compliance and confirmed cargo. No purchase is required to register your interest.</p>
        </div>
      </section>
      <section id="join" className={styles.section}>
        <div className={styles.formLayout}>
          <div><p className={styles.kicker}>Join the community</p><h2>Tell us about your business plans.</h2><p>Whether you are exploring your first business, building a brand or expanding an established company, we would like to hear from you. Every member's ideas are welcome.</p><p>We will use your registration to understand your business goals, starting budget and timeline, then respond with the next steps.</p><p>You can also join the WhatsApp Community directly without completing this form.</p><a href="https://chat.whatsapp.com/In5mcxOf1Db3oAs7m2gvfB" className={styles.whatsapp} target="_blank" rel="noopener noreferrer">Join our WhatsApp Community</a></div>
          <CommunityRegistration />
        </div>
      </section>
      <section className={styles.section}>
        <h2>Frequently asked questions</h2>
        <details><summary>Do I need an existing business?</summary><p>No. We welcome aspiring entrepreneurs as well as established business owners.</p></details>
        <details><summary>Is the club only about importing from China?</summary><p>No. China-to-UK is our initial sourcing focus. We aim to explore other international markets and opportunities for creating brands, business partnerships and production as the community grows.</p></details>
        <details><summary>Can I join from Nigeria?</summary><p>Yes, you can register your interest. The UK is our initial operational focus; expansion into Nigeria and elsewhere depends on suitable local partnerships and compliance arrangements.</p></details>
        <details><summary>Can I join without buying anything today?</summary><p>Yes. General registration does not require an order or payment. Any optional paid services and order terms will be explained before you choose to commit.</p></details>
      </section>
      <section className={styles.section}><p className={styles.kicker}>Powered by MARVDELUXE GATEWAY LTD</p></section>
    </main>
  );
}
