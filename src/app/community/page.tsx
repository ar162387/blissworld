import type { Metadata } from "next";
import { CommunityRegistration } from "./Registration";
import styles from "./community.module.css";

export const metadata: Metadata = {
  title: "China Bulk Buying & Importers Club",
  description: "Connect with business-minded people in the UK, explore direct China sourcing, collective purchasing and shared container shipping. Register your interest.",
  alternates: { canonical: "https://marvdeluxe.com/community" },
};

const opportunities = [
  ["Source directly", "Explore manufacturers and wholesale suppliers in China, with sourcing and product inspection support."],
  ["Buy collectively", "Combine demand for suitable products to meet wholesale quantities and explore better purchasing terms."],
  ["Share shipping", "Plan consolidated shipments with other buyers and receive individual, itemised quotations."],
  ["Build your network", "Meet aspiring entrepreneurs and established retailers, discuss product opportunities and learn together."],
];

export default function CommunityPage() {
  return (
    <main id="main" className={styles.page}>
      <section className={styles.hero}>
        <div className={styles.wrap}>
          <p className={styles.kicker}>Marvdeluxe Gateway Ltd presents</p>
          <h1>China Bulk Buying <br />&amp; Importers Club</h1>
          <p className={styles.lead}>Buy together. Import smarter. Grow bigger.</p>
          <p>Connect with UK business owners and aspiring entrepreneurs to explore direct China sourcing, group purchasing and shared container shipping.</p>
          <a href="#join" className={styles.cta}>Join our business community today</a>
          <div className={styles.routes}>
            <span>China → United Kingdom · Initial launch</span>
            <span>China → Nigeria · Register your interest</span>
          </div>
        </div>
      </section>
      <section className={styles.section} aria-labelledby="opportunities">
        <h2 id="opportunities">Business opportunities, together.</h2>
        <div className={styles.grid}>
          {opportunities.map(([title, body]) => (
            <article key={title} className={styles.card}><h3>{title}</h3><p>{body}</p></article>
          ))}
        </div>
      </section>
      <section className={styles.steps}>
        <div className={styles.section}>
          <h2>How the club works</h2>
          <ol>
            <li><strong>Register your interest</strong><p>Introduce yourself and tell us your business goals, timeline and approximate starting budget.</p></li>
            <li><strong>Meet the community</strong><p>Receive invitations to business discussions and sourcing opportunities.</p></li>
            <li><strong>Explore collective orders</strong><p>Review products, supplier quotations, shipping and payment terms before committing to an order.</p></li>
          </ol>
          <p>Our initial goal is to build a network capable of organising ten UK containers over 2027, subject to buyer demand, compliance and confirmed cargo. No purchase is required to register your interest.</p>
        </div>
      </section>
      <section id="join" className={styles.section}>
        <div className={styles.formLayout}>
          <div><p className={styles.kicker}>Join the community</p><h2>Tell us about your business plans.</h2><p>Whether you are starting your first business or expanding one, we would like to hear from you.</p><p>We will use your registration to understand your business goals, your starting budget and when you plan to begin, then respond with the next steps. The private buyer groups and purchasing services are optional.</p></div>
          <CommunityRegistration />
        </div>
      </section>
      <section className={styles.section}>
        <h2>Frequently asked questions</h2>
        <details><summary>Do I need an existing business?</summary><p>No. We welcome aspiring entrepreneurs as well as established business owners.</p></details>
        <details><summary>Can I import to Nigeria?</summary><p>You can register your interest. UK shipments are our initial focus; Nigeria shipments will be arranged separately when the appropriate logistics and compliance arrangements are in place.</p></details>
        <details><summary>Can I join without buying anything today?</summary><p>Yes. General registration does not require an order or payment. Any optional paid services and order terms will be explained before you choose to commit.</p></details>
      </section>
    </main>
  );
}
