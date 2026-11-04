"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import Image from "next/image";
import Link from "next/link";
import { gsap } from "gsap";
import { categories, type Category } from "@/data/catalogue";
import { Arrow } from "./Icons";
import "./Book.css";

const OPEN = 0.85;
const REST = 0.5;
const TURN = 0.65;
const STEP = REST + TURN;
const END = OPEN + (categories.length - 1) * STEP + REST;
const STRIPS = 18;
const clamp = (value: number) => Math.max(0, Math.min(1, value));

function PrintedStory({
  category,
  page,
}: {
  category: Category;
  page: number;
}) {
  return (
    <div className="folio-story">
      <div className="folio-running">
        <span>MARVDELUXE</span>
        <span>THE EVERYDAY COLLECTION</span>
      </div>
      <div className="folio-story-main">
        <p className="folio-kicker">
          CHAPTER {category.number} / {category.name}
        </p>
        <h2>
          {category.title.split("\n").map((line) => (
            <span key={line}>{line}</span>
          ))}
        </h2>
        <div className="folio-story-rule" />
        <p className="folio-description">{category.description}</p>
        <Link className="folio-explore" href={`/collections/${category.id}`}>
          Explore the collection <Arrow diagonal />
        </Link>
      </div>
      <div className="folio-foot">
        <span>QUALITY. STYLE. EVERYDAY LIVING.</span>
        <span>{String(page * 2 + 1).padStart(2, "0")}</span>
      </div>
    </div>
  );
}

export function Book() {
  const root = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const strips = useRef<(HTMLDivElement | null)[]>([]);
  const pointer = useRef<{ x: number; y: number } | null>(null);
  const preventClick = useRef(false);
  const [view, setView] = useState({
    page: 0,
    next: 0,
    turning: false,
    opened: false,
  });
  const [reduced, setReduced] = useState(false);
  const [simple, setSimple] = useState(false);
  const pageRef = useRef(0);
  const category = categories[view.page];
  const nextCategory = categories[view.next];

  useEffect(() => {
    const element = root.current!;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const prefersSimple = () => motion.matches || simple;
    const mobile = window.matchMedia("(max-width: 600px)");
    let frame = 0;
    let width = 0;
    const model = { value: 0 };
    let tween: gsap.core.Tween | undefined;
    let previous = "";

    const paint = () => {
      const t = model.value;
      const opening = clamp(t / OPEN);
      const pageProgress = Math.max(0, t - OPEN);
      const page = Math.min(
        categories.length - 1,
        Math.floor(pageProgress / STEP),
      );
      const flip =
        page < categories.length - 1
          ? clamp((pageProgress - page * STEP - REST) / TURN)
          : 0;
      const turning = flip > 0 && flip < 1;
      const next = turning ? page + 1 : page;
      const opened = opening > 0.98;
      const key = `${page}:${next}:${turning}:${opened}`;
      if (key !== previous) {
        previous = key;
        pageRef.current = page;
        setView({ page, next, turning, opened });
      }
      element.style.setProperty("--opening", String(opening));
      element.style.setProperty(
        "--lift",
        String(Math.max(Math.sin(opening * Math.PI), Math.sin(flip * Math.PI))),
      );
      element.style.setProperty("--cover-angle", `${-180 * opening}deg`);
      element.style.setProperty(
        "--left-reveal",
        String(clamp((opening - 0.45) / 0.35)),
      );
      element.style.setProperty(
        "--cover-show",
        opening >= 0.999 ? "hidden" : "visible",
      );
      element.style.setProperty(
        "--cast-shadow",
        String(Math.sin(flip * Math.PI) * 0.3),
      );
      element.style.setProperty("--journey", `${(t / END) * 100}%`);
      // A continuous paper surface: each narrow section follows the same bent sheet.
      // The tip lags behind the spine, and the bend relaxes as it lands.
      const bend = Math.sin(flip * Math.PI) * 0.5;
      let x = 0,
        z = 2;
      const segmentWidth = width / STRIPS;
      for (let i = 0; i < STRIPS; i++) {
        const angle =
          -Math.PI * flip + bend * Math.sin((i / (STRIPS - 1)) * Math.PI);
        const strip = strips.current[i];
        if (strip) {
          strip.style.transform = `translate3d(${x}px,0,${z}px) rotateY(${angle}rad)`;
          strip.style.setProperty(
            "--shade",
            String(Math.abs(Math.sin(angle)) * 0.17),
          );
        }
        x += Math.cos(angle) * segmentWidth;
        z -= Math.sin(angle) * segmentWidth;
      }
    };
    const update = () => {
      frame = 0;
      if (prefersSimple()) return;
      const top = element.getBoundingClientRect().top + window.scrollY;
      const range = Math.max(1, element.offsetHeight - window.innerHeight);
      const target = clamp((window.scrollY - top) / range) * END;
      tween?.kill();
      tween = gsap.to(model, {
        value: target,
        duration: 0.24,
        ease: "power1.out",
        onUpdate: paint,
      });
    };
    const scroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    const resize = () => {
      if (prefersSimple()) model.value = OPEN + pageRef.current * STEP + 0.1;
      width = (stage.current?.clientWidth ?? 0) * (mobile.matches ? 1 : 0.5);
      element.style.setProperty("--sheet-width", `${width}px`);
      paint();
      scroll();
    };
    const configure = () => {
      tween?.kill();
      setReduced(prefersSimple());
      element.dataset.reduced = String(prefersSimple());
      model.value = prefersSimple()
        ? OPEN + pageRef.current * STEP + 0.1
        : model.value;
      resize();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(stage.current!);
    motion.addEventListener("change", configure);
    window.addEventListener("scroll", scroll, { passive: true });
    window.addEventListener("resize", resize);
    configure();
    return () => {
      cancelAnimationFrame(frame);
      tween?.kill();
      observer.disconnect();
      motion.removeEventListener("change", configure);
      window.removeEventListener("scroll", scroll);
      window.removeEventListener("resize", resize);
    };
  }, [simple]);

  function goToPage(page: number) {
    const selected = Math.max(0, Math.min(categories.length - 1, page));
    if (reduced) {
      pageRef.current = selected;
      setView({ page: selected, next: selected, turning: false, opened: true });
      return;
    }
    const element = root.current!;
    const top = element.getBoundingClientRect().top + window.scrollY;
    const target = OPEN + selected * STEP + REST * 0.45;
    window.scrollTo({
      top: top + (target / END) * (element.offsetHeight - window.innerHeight),
      behavior: "smooth",
    });
  }

  return (
    <section
      ref={root}
      className="folio-journey"
      id="book"
      aria-label="MarvDeluxe interactive catalogue"
    >
      <div className="folio-sticky">
        <div className="folio-heading">
          <div>
            <p className="folio-kicker">THE MARVDELUXE LOOKBOOK · VOL. 01</p>
            <h1>
              A world of <em>little joys.</em>
            </h1>
            <p className="folio-intro-hint">
              {reduced
                ? "Explore a chapter. Find your everyday."
                : "Scroll to unfold our world."}
            </p>
          </div>
          <div className="folio-heading-actions">
            <a href="#collections" className="folio-skip">
              Skip to the collection <Arrow diagonal />
            </a>
            <button
              className="folio-motion-toggle"
              aria-pressed={simple}
              onClick={() => {
                const top =
                  root.current!.getBoundingClientRect().top + window.scrollY;
                window.scrollTo({ top, behavior: "instant" });
                setSimple(!simple);
              }}
            >
              {simple ? "Restore scroll experience" : "Read without animation"}
            </button>
          </div>
        </div>
        <div className="folio-scene">
          <div className="folio-table-light" aria-hidden="true" />
          <div
            ref={stage}
            className="folio-book"
            role="region"
            tabIndex={0}
            aria-label="Interactive lookbook. Scroll to unfold, or use left and right arrow keys for chapters."
            onKeyDown={(e) => {
              if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
                e.preventDefault();
                goToPage(
                  !view.opened
                    ? 0
                    : view.page + (e.key === "ArrowRight" ? 1 : -1),
                );
              }
              if (e.key === "Home") {
                e.preventDefault();
                goToPage(0);
              }
              if (e.key === "End") {
                e.preventDefault();
                goToPage(categories.length - 1);
              }
            }}
            onPointerDown={(e) => {
              pointer.current = { x: e.clientX, y: e.clientY };
              preventClick.current = false;
            }}
            onPointerUp={(e) => {
              const start = pointer.current;
              if (
                start &&
                Math.abs(e.clientX - start.x) > 60 &&
                Math.abs(e.clientX - start.x) > Math.abs(e.clientY - start.y)
              ) {
                preventClick.current = true;
                goToPage(
                  !view.opened ? 0 : view.page + (e.clientX < start.x ? 1 : -1),
                );
              }
              pointer.current = null;
            }}
            onPointerCancel={() => {
              pointer.current = null;
            }}
            onClickCapture={(e) => {
              if (preventClick.current) {
                e.preventDefault();
                e.stopPropagation();
                preventClick.current = false;
              }
            }}
          >
            <div
              className="folio-binding folio-binding-left"
              aria-hidden="true"
            />
            <div
              className="folio-binding folio-binding-right"
              aria-hidden="true"
            />
            <div className="folio-left" inert={!view.opened || view.turning}>
              <PrintedStory category={category} page={view.page} />
            </div>
            <div className="folio-right" inert={!view.opened || view.turning}>
              <Image
                src={nextCategory.image}
                alt={`${nextCategory.name} — MarvDeluxe concept editorial`}
                fill
                priority
                sizes="(max-width: 600px) 90vw, 46vw"
              />
              <Link
                href={`/collections/${nextCategory.id}`}
                className="folio-photo-link"
                aria-label={`Explore ${nextCategory.name}`}
              >
                <span>
                  {nextCategory.name}
                  <small>CONCEPT EDITORIAL</small>
                </span>
                <Arrow diagonal />
              </Link>
              <span className="folio-photo-number">
                {String(view.next * 2 + 2).padStart(2, "0")}
              </span>
            </div>
            <div className="folio-spine" aria-hidden="true" />
            <div className="folio-turn-shadow" aria-hidden="true" />
            <div
              className="folio-paper-turn"
              aria-hidden="true"
              inert
              style={{ visibility: view.turning ? "visible" : "hidden" }}
            >
              {Array.from({ length: STRIPS }, (_, i) => (
                <div
                  className="folio-strip"
                  key={i}
                  ref={(el) => {
                    strips.current[i] = el;
                  }}
                  style={{ "--strip": i, "--strips": STRIPS } as CSSProperties}
                >
                  <div className="folio-strip-front">
                    <div
                      className="folio-strip-art"
                      style={{ backgroundImage: `url(${category.image})` }}
                    />
                    <span className="folio-paper-shading" />
                  </div>
                  <div className="folio-strip-back">
                    <div className="folio-strip-story">
                      <PrintedStory category={nextCategory} page={view.next} />
                    </div>
                    <span className="folio-paper-shading" />
                  </div>
                </div>
              ))}
            </div>
            <div className="folio-cover" inert={view.opened}>
              <div className="folio-cover-front">
                <span className="folio-cover-edition">
                  THE EVERYDAY COLLECTION
                </span>
                <Image
                  src="/images/marvdeluxe-logo.png"
                  alt="MarvDeluxe — Quality, style, everyday living"
                  width={400}
                  height={400}
                  priority
                />
                <div className="folio-cover-title">
                  A world of
                  <br />
                  <em>little joys.</em>
                </div>
                <button onClick={() => goToPage(0)} className="folio-open">
                  Open the lookbook <Arrow />
                </button>
                <span className="folio-cover-foot">
                  VOLUME 01 <span>MARVDELUXE</span>
                </span>
              </div>
              <div className="folio-cover-back" aria-hidden="true" inert>
                <PrintedStory category={categories[0]} page={0} />
              </div>
            </div>
          </div>
        </div>
        <div className="folio-navigation">
          <div className="folio-status">
            <span className="folio-scroll-mark" aria-hidden="true">
              ↓
            </span>
            <span>
              {!view.opened
                ? "SCROLL TO UNFOLD"
                : reduced
                  ? "EXPLORE THE CHAPTERS"
                  : "SCROLL TO TURN THE PAGES"}
              <small>
                {!view.opened
                  ? "Your everyday, beautifully bound."
                  : `${category.number} / 05 — ${category.name}`}
              </small>
            </span>
          </div>
          <nav className="folio-chapters" aria-label="Lookbook chapters">
            {categories.map((c, i) => (
              <button
                key={c.id}
                onClick={() => goToPage(i)}
                aria-pressed={view.opened && view.page === i}
              >
                <span>{c.number}</span>
                {c.name}
              </button>
            ))}
          </nav>
          <div className="folio-arrows">
            <button
              onClick={() => goToPage(view.page - 1)}
              disabled={view.page === 0}
              aria-label="Previous chapter"
            >
              <Arrow className="reverse" />
            </button>
            <button
              onClick={() => goToPage(view.opened ? view.page + 1 : 0)}
              disabled={view.opened && view.page === 4}
              aria-label={view.opened ? "Next chapter" : "Open lookbook"}
            >
              <Arrow />
            </button>
          </div>
        </div>
        <div className="folio-scroll-progress" aria-hidden="true">
          <span />
        </div>
        <p className="sr-only" aria-live="polite">
          {view.opened
            ? `Chapter ${category.number} of 5: ${category.name}`
            : "Scroll down or press Open the lookbook to begin."}
        </p>
      </div>
    </section>
  );
}
