"use client";
import Link from "next/link";
import Image from "next/image";
import { useStore } from "./StoreProvider";
import { categorySearchHref } from "@/data/shopping";
import { Arrow } from "../Icons";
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
        <Link href="/catalogue">
          Shop all pieces <span aria-hidden="true">↗</span>
        </Link>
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
              alt={
                category.editorial
                  ? `${category.name} — styled concept`
                  : category.name
              }
              fill
              sizes="(max-width:700px) 95vw, 45vw"
              priority={index < 3}
              unoptimized={
                category.image.startsWith("data:") ||
                category.image.startsWith("blob:")
              }
            />
            {category.editorial && (
              <span className="category-mood-concept">Styled concept</span>
            )}
            <span className="category-mood-label">
              <span>
                <span className="category-mood-action">
                  Explore the collection
                </span>
                <span className="category-mood-name">{category.name}</span>
              </span>
              <span className="category-mood-arrow">
                <Arrow diagonal />
              </span>
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
