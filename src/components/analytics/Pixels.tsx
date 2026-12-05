"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { CONSENT_KEY, hasMarketingConsent } from "@/lib/track";

// MarvDeluxe Meta Pixel. A Vercel env var can override it.
const META_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID || "1526372139305093";
const TIKTOK_ID = process.env.NEXT_PUBLIC_TIKTOK_PIXEL_ID;
const GOOGLE_ID = process.env.NEXT_PUBLIC_GOOGLE_TAG_ID; // G-XXXX or AW-XXXX

function addScript(src: string) {
  const s = document.createElement("script");
  s.async = true;
  s.src = src;
  document.head.appendChild(s);
}

function loadMeta(id: string) {
  if (window.fbq) return;
  /* eslint-disable */
  (function (f: any, b: any, e: any, v: any) {
    if (f.fbq) return;
    const n: any = (f.fbq = function () {
      n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments);
    });
    if (!f._fbq) f._fbq = n;
    n.push = n;
    n.loaded = true;
    n.version = "2.0";
    n.queue = [];
    addScript(v);
  })(
    window,
    document,
    "script",
    "https://connect.facebook.net/en_US/fbevents.js",
  );
  /* eslint-enable */
  window.fbq!("init", id);
}

function loadTikTok(id: string) {
  if (window.ttq) return;
  /* eslint-disable */
  const w: any = window;
  w.TiktokAnalyticsObject = "ttq";
  const ttq: any = (w.ttq = w.ttq || []);
  ttq.methods = [
    "page",
    "track",
    "identify",
    "instances",
    "debug",
    "on",
    "off",
    "once",
    "ready",
    "alias",
    "group",
    "enableCookie",
    "disableCookie",
  ];
  ttq.setAndDefer = function (t: any, e: string) {
    t[e] = function () {
      t.push([e].concat(Array.prototype.slice.call(arguments, 0)));
    };
  };
  for (const m of ttq.methods) ttq.setAndDefer(ttq, m);
  ttq.load = function (pixelId: string) {
    addScript(
      "https://analytics.tiktok.com/i18n/pixel/events.js?sdkid=" +
        pixelId +
        "&lib=ttq",
    );
  };
  ttq.load(id);
  /* eslint-enable */
}

function loadGoogle(id: string) {
  if (window.gtag) return;
  addScript(`https://www.googletagmanager.com/gtag/js?id=${id}`);
  const w = window as unknown as { dataLayer: unknown[] };
  w.dataLayer = w.dataLayer || [];
  window.gtag = function () {
    // eslint-disable-next-line prefer-rest-params
    w.dataLayer.push(arguments);
  };
  window.gtag("js", new Date());
  window.gtag("config", id, { send_page_view: false });
}

/** Loads the ad pixels only after the visitor accepts cookies, and records page views. */
export function Pixels() {
  const pathname = usePathname();
  const [enabled, setEnabled] = useState(false);
  const loaded = useRef(false);

  useEffect(() => {
    const check = () => setEnabled(hasMarketingConsent());
    check();
    const onChange = () => check();
    const onStorage = (e: StorageEvent) => {
      if (e.key === CONSENT_KEY) check();
    };
    window.addEventListener("md-consent-change", onChange);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("md-consent-change", onChange);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  useEffect(() => {
    if (!enabled || loaded.current) return;
    loaded.current = true;
    if (META_ID) loadMeta(META_ID);
    if (TIKTOK_ID) loadTikTok(TIKTOK_ID);
    if (GOOGLE_ID) loadGoogle(GOOGLE_ID);
  }, [enabled]);

  // Page view on first load and on every page change
  useEffect(() => {
    if (!enabled) return;
    window.fbq?.("track", "PageView");
    window.ttq?.page();
    window.gtag?.("event", "page_view", { page_path: pathname });
  }, [enabled, pathname]);

  return null;
}
