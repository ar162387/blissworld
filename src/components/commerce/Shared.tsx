"use client";
import { useCommerce } from "@/lib/demo-store";
import { money } from "@/data/pricing";
export function MediaImage({
  src,
  alt = "",
  className = "",
  loading,
}: {
  src: string;
  alt?: string;
  className?: string;
  loading?: "eager" | "lazy";
}) {
  const resolved = useCommerce((s) => s.media[src] ?? src);
  return (
    <img
      src={
        resolved.startsWith("media:")
          ? "/images/marvdeluxe-monogram.webp"
          : resolved
      }
      alt={alt}
      className={className}
      loading={loading}
    />
  );
}
export function Quantity({
  value,
  max,
  onChange,
  label = "Quantity",
}: {
  value: number;
  max: number;
  onChange: (n: number) => void;
  label?: string;
}) {
  return (
    <div className="quantity">
      <button
        type="button"
        aria-label={`Decrease ${label}`}
        disabled={value === 0}
        onClick={() => onChange(value - 1)}
      >
        −
      </button>
      <input
        aria-label={label}
        type="number"
        min="0"
        max={max}
        value={value}
        onChange={(e) => {
          if (e.target.value !== "") onChange(Number(e.target.value));
        }}
      />
      <button
        type="button"
        aria-label={`Increase ${label}`}
        disabled={value >= max}
        onClick={() => onChange(value + 1)}
      >
        +
      </button>
    </div>
  );
}

export function WorkspacePrice({
  original,
  current,
}: {
  original: number;
  current: number;
}) {
  return (
    <span className="workspace-price">
      {original !== current && (
        <del>
          <span className="sr-only">Original price </span>
          {money(original)}
        </del>
      )}
      <strong>
        <span className="sr-only">Current price </span>
        {money(current)}
      </strong>
    </span>
  );
}
