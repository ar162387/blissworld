import type { CSSProperties } from "react";
import type { StoreProduct } from "@/data/store";
import { colourAttribute } from "./product-variants";

type Tone = { hue: number; chroma: number; pale?: boolean };

const stone: Tone = { hue: 64, chroma: 0.035, pale: true };
const warm: Tone = { hue: 72, chroma: 0.038 };
const rose: Tone = { hue: 353, chroma: 0.075 };
const red: Tone = { hue: 23, chroma: 0.09 };
const teal: Tone = { hue: 182, chroma: 0.075 };
const blue: Tone = { hue: 246, chroma: 0.075 };
const violet: Tone = { hue: 298, chroma: 0.065 };
const darkNeutral: Tone = { hue: 253, chroma: 0.025 };
const silver: Tone = { hue: 250, chroma: 0.025, pale: true };

const tones: Record<string, Tone> = {
  aqua: { ...teal, pale: true },
  beige: stone,
  berry: rose,
  black: darkNeutral,
  blue,
  blush: { ...rose, pale: true },
  brown: warm,
  burgundy: { ...rose, hue: 13 },
  charcoal: darkNeutral,
  chocolate: warm,
  cocoa: warm,
  cream: stone,
  gold: warm,
  gray: silver,
  green: { hue: 147, chroma: 0.065 },
  grey: silver,
  ice: { ...blue, pale: true },
  ivory: stone,
  lavender: { ...violet, pale: true },
  lilac: { ...violet, pale: true },
  mint: { ...teal, pale: true },
  navy: { ...blue, chroma: 0.05 },
  olive: { hue: 115, chroma: 0.055 },
  orange: { hue: 55, chroma: 0.095 },
  peach: { hue: 53, chroma: 0.07, pale: true },
  pink: rose,
  purple: violet,
  red,
  sand: stone,
  scarlet: red,
  silver,
  sky: { ...blue, pale: true },
  stone,
  tan: warm,
  taupe: stone,
  teal,
  turquoise: teal,
  white: stone,
  yellow: { ...warm, pale: true },
};

function tonesFor(label: string) {
  return (label.toLowerCase().match(/[a-z]+/g) ?? [])
    .map((word) => tones[word])
    .filter((tone): tone is Tone => Boolean(tone));
}

// The original catalogue was imported as white-backed crops.
function whiteBacked(src: string) {
  return (
    src.startsWith("/images/products/") ||
    src.startsWith("/images/originals/") ||
    src.includes("/marvdeluxe/catalogue/")
  );
}

export function productBackdrop(
  product: StoreProduct,
  image = product.image,
):
  | (CSSProperties & { "--product-photo-blend": "normal" | "multiply" })
  | undefined {
  if (product.concept) return;

  const colour = colourAttribute(product);
  const variants = product.combinations ?? [];
  const colours = colour
    ? colour.values.filter(
        (label) =>
          !variants.length ||
          variants.some(
            (variant) => variant.enabled && variant.values[colour.id] === label,
          ),
      )
    : product.options.map((option) => option.name);

  const [first, second] = [...new Set(colours)].slice(0, 2);
  const [primary = stone, accent] = tonesFor(first ?? product.colour);
  const [secondary = accent ?? (primary === stone ? silver : stone)] = second
    ? tonesFor(second)
    : [];
  const legacy = whiteBacked(product.image);
  const pale = primary.pale || secondary.pale;
  const highlight = legacy ? 0.97 : pale ? 0.85 : 0.94;
  const edge = legacy ? 0.88 : pale ? 0.73 : 0.79;
  const tint = (tone: Tone, lightness: number, strength = 1) =>
    `oklch(${lightness} ${tone.chroma * strength} ${tone.hue})`;

  return {
    isolation: "isolate",
    backgroundImage: [
      "repeating-linear-gradient(118deg, transparent 0 4px, rgb(255 255 255 / 0.025) 4px 5px)",
      `radial-gradient(ellipse at 47% 37%, ${tint(stone, highlight, 0.48)}, transparent 74%)`,
      `linear-gradient(145deg, ${tint(primary, edge + 0.045, 0.65)}, ${tint(secondary, edge, 0.62)})`,
    ].join(", "),
    "--product-photo-blend": whiteBacked(image) ? "multiply" : "normal",
  };
}
