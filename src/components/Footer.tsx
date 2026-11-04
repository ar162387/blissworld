"use client";
import Link from "next/link";
import { useCommerce } from "@/lib/demo-store";
import { usePathname } from "next/navigation";
import { useStore } from "./store/StoreProvider";
import { categoryHref } from "@/data/store";
import { Arrow, Sparkle } from "./Icons";
export function Footer() {
  const { store } = useStore();
  const pathname = usePathname();
  const categories = store.categories;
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
            Find your next favourite <Arrow diagonal />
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
            <Link href="/catalogue">Shop the collection</Link>
            <Link href="/#collections">Discover</Link>
            <Link href="/catalogue">All products</Link>
            <Link href="/studio">Owner workspace</Link>
          </div>
        </div>
      </div>
      <div className="footer-wordmark">
        {settings.name.toUpperCase()}
        <span>
          <Sparkle />
        </span>
      </div>
      <div className="footer-bottom">
        <span>© {new Date().getFullYear()} MarvDeluxe</span>
        <span>Quality · Style · Everyday living</span>
        <span>{settings.description}</span>
      </div>
    </footer>
  );
}
