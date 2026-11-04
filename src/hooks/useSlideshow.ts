"use client";
import { useEffect, useState } from "react";

export function useSlideshow(count: number) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (paused || hovered || focused || count < 2 || motion.matches) return;
    const timer = window.setInterval(() => {
      if (!document.hidden && !motion.matches)
        setIndex((value) => (value + 1) % count);
    }, 6500);
    return () => window.clearInterval(timer);
  }, [count, paused, hovered, focused]);
  return {
    active: count ? index % count : 0,
    paused,
    toggle: () => setPaused((value) => !value),
    select: (value: number) => {
      if (count) setIndex((value + count) % count);
      setPaused(true);
    },
    interaction: {
      onMouseEnter: () => setHovered(true),
      onMouseLeave: () => setHovered(false),
      onFocusCapture: () => setFocused(true),
      onBlurCapture: (event: React.FocusEvent<HTMLElement>) => {
        if (!event.currentTarget.contains(event.relatedTarget))
          setFocused(false);
      },
    },
  };
}
