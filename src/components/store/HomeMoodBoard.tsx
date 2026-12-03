"use client";
import { StoreLink as Link } from "@/components/StoreLink";
import Image from "next/image";
import { useStore } from "./StoreProvider";
import { categorySearchHref } from "@/data/shopping";
import "../Shopping.css";
export function HomeMoodBoard() {
  const { store } = useStore();
  return (
    <section
      className="home-shop"
      id="collections"
      aria-labelledby="home-shop-title"
    >
      <div className="home-shop-heading">
        <div>
          <p className="eyebrow">EXPLORE YOUR EVERYDAY WORLD</p>
          <h1 id="home-shop-title">
            Find your kind of <em>bliss.</em>
          </h1>
        </div>
        <Link href="/catalogue">Shop all pieces</Link>
      </div>
      <div className="category-moodboard">
        {store.categories.map((category, index) => (
          <Link
            className={`category-mood-card category-mood-${category.id}`}
            key={category.id}
            href={categorySearchHref(category)}
            style={{ background: category.colour }}
          >
            <Image
              src={category.image}
              alt=""
              fill
              sizes="(max-width:700px) 95vw, 45vw"
              priority={index < 3}
              unoptimized={
                category.image.startsWith("data:") ||
                category.image.startsWith("blob:")
              }
            />
            <span className="category-mood-label">
              <span>
                <span className="category-mood-action">
                  Explore the collection
                </span>
                <span className="category-mood-name">{category.name}</span>
              </span>
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
