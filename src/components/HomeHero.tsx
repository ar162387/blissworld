"use client";
import Image from "next/image";
import Link from "next/link";
import { Arrow } from "./Icons";
import { useSlideshow } from "@/hooks/useSlideshow";
import "./HomeHero.css";

const campaigns = [
  {
    image: "/images/editorial/everyday-campaign-v2.webp",
    alt: "Burgundy handbag, ivory bottle and cocoa knitwear styled on warm stone plinths",
    eyebrow: "THE ART OF EVERYDAY",
    title: "Beautiful things.",
    accent: "Better together.",
    description:
      "A favourite bag. A softer shade. Little details that bring your everyday world together.",
    link: "Explore the collection",
    href: "/catalogue",
  },
  {
    image: "/images/editorial/school-campaign-v2.webp",
    alt: "Lavender backpack, sage lunch bag and pastel school-day accessories in a sunlit studio",
    eyebrow: "LITTLE WORLDS, BIG POSSIBILITIES",
    title: "For their little",
    accent: "big adventures.",
    description:
      "Colourful companions for school days, small discoveries and everything in between.",
    link: "Discover school essentials",
    href: "/collections/school",
  },
];
export function HomeHero() {
  const show = useSlideshow(campaigns.length);
  const campaign = campaigns[show.active];
  return (
    <section
      className="campaign-hero"
      aria-label="The Blissworld campaigns"
      aria-roledescription="carousel"
      {...show.interaction}
    >
      <div className="campaign-scenes">
        {campaigns.map((item, index) => (
          <div
            key={item.image}
            className={`campaign-scene ${index === show.active ? "is-active" : ""}`}
            aria-hidden={index !== show.active}
          >
            <Image
              src={item.image}
              alt={item.alt}
              fill
              sizes="100vw"
              priority={index === 0}
            />
          </div>
        ))}
      </div>
      <div className="campaign-copy" key={campaign.title}>
        <p className="eyebrow">{campaign.eyebrow}</p>
        <h1>
          {campaign.title}
          <br />
          <em>{campaign.accent}</em>
        </h1>
        <p className="campaign-description">{campaign.description}</p>
        <Link className="button dark" href={campaign.href}>
          {campaign.link}
          <Arrow diagonal />
        </Link>
      </div>
      <div className="campaign-bottom">
        <span className="campaign-disclosure">
          Styled campaign · Concept imagery
        </span>
        <div className="campaign-controls">
          <span>
            {String(show.active + 1).padStart(2, "0")} /{" "}
            {String(campaigns.length).padStart(2, "0")}
          </span>
          <button
            aria-label="Previous campaign"
            onClick={() => show.select(show.active - 1)}
          >
            <span className="reverse">
              <Arrow />
            </span>
          </button>
          <button
            aria-label={show.paused ? "Play campaigns" : "Pause campaigns"}
            onClick={show.toggle}
          >
            {show.paused ? "Play" : "Pause"}
          </button>
          <button
            aria-label="Next campaign"
            onClick={() => show.select(show.active + 1)}
          >
            <Arrow />
          </button>
        </div>
      </div>
    </section>
  );
}
