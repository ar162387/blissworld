"use client";
import { StoreLink as Link } from "@/components/StoreLink";
import { useCommerce } from "@/lib/demo-store";
import { usePathname } from "next/navigation";
import { useStore } from "./store/StoreProvider";
import { storeSupport } from "@/lib/support";
import { currentStoreDescription } from "@/lib/brand";
import { categoryHref, hasPublishedProducts } from "@/data/store";
export function Footer() {
  const { store, ready } = useStore();
  const pathname = usePathname();
  const categories = ready
    ? store.categories.filter((c) => hasPublishedProducts(store, c.id))
    : [];
  const settings = useCommerce((s) => s.data.settings);
  if (pathname === "/studio") return null;
  return (
    <footer className="footer">
      <div className="footer-top">
        <div>
          <p className="eyebrow">WELCOME TO OUR WORLD</p>
          <h2>
            Everyday things.
            <br />
            <em>Extraordinary feeling.</em>
          </h2>
          <Link className="text-link" href="/catalogue">
            Find your next favourite
          </Link>
        </div>
        <div className="footer-links">
          <div>
            <p>EXPLORE</p>
            {categories.map((c) => (
              <Link key={c.id} href={categoryHref(c.id)}>
                {c.name}
              </Link>
            ))}
          </div>
          <div>
            <p>MARVDELUXE</p>
            <Link href="/about">Our world</Link>
            <Link href="/community">Global Importers &amp; Business Builders Club</Link>
            <Link href="/catalogue">Shop the collection</Link>
            <Link href="/#collections">Discover</Link>
          </div>
          <div>
            <p>CUSTOMER CARE</p>
            <Link href="/#faqs">FAQs</Link>
            <Link href="/delivery">Delivery</Link>
            <Link href="/returns">Returns &amp; refunds</Link>
            <Link href="/contact">Contact</Link>
            <a href={`mailto:${storeSupport.email}`}>{storeSupport.email}</a>
            <a href={storeSupport.phoneUri}>{storeSupport.phone}</a>
            <Link href="/terms">Terms &amp; conditions</Link>
            <Link href="/privacy">Privacy information</Link>
            <Link href="/privacy#cookies">Cookies</Link>
            <button
              type="button"
              className="footer-cookie-settings"
              onClick={() => window.dispatchEvent(new Event("md-open-cookies"))}
            >
              Cookie settings
            </button>
          </div>
        </div>
      </div>
      <div className="footer-wordmark">{settings.name.toUpperCase()}</div>
      <div className="footer-bottom">
        <span>
          © {new Date().getFullYear()} {storeSupport.company}
        </span>
        <span>Quality · Style · Everyday living</span>
        <span>{currentStoreDescription(settings.description)}</span>
        <a href="https://www.vibecoderzz.com/">Website by Vibecoderzz</a>
      </div>
    </footer>
  );
}
