"use client";
import { useState } from "react";
import { useStore } from "./store/StoreProvider";
import { findItem } from "@/data/store";
import { money } from "@/data/pricing";
import Link from "next/link";
import { itemHref } from "@/data/store";
import { Price } from "./store/Price";
import { Arrow } from "./Icons";
export function Enquiry({
  initialProduct = "",
  initialVariation = "",
  initialSize = "",
}: {
  initialProduct?: string;
  initialVariation?: string;
  initialSize?: string;
}) {
  const { store } = useStore();
  const products = store.products.filter((p) => p.published);
  const [product, setProduct] = useState(initialProduct),
    [name, setName] = useState(""),
    [message, setMessage] = useState(""),
    [status, setStatus] = useState(""),
    [variation, setVariation] = useState(initialVariation),
    [chosenSize, setChosenSize] = useState(initialSize);
  const found = findItem(store, product);
  const selected = found?.published ? found : undefined;
  const option =
    selected?.options.find((o) => o.name === variation) ??
    selected?.options.find((o) => o.id === product) ??
    selected?.options[0];
  const size = selected?.sizes.includes(chosenSize)
    ? chosenSize
    : selected?.sizes[0];
  const text = `Hello MarvDeluxe,${name ? ` my name is ${name}.` : ""}\n\n${selected ? `I’d like to enquire about ${selected.name} (${option?.name}${size ? `, ${size}` : ""})${selected.concept ? " — concept collection" : ""}.` : "I’d like to know more about your collection."}\n${selected && option && !selected.concept ? `${selected.pricingConfirmed ? "Listed" : "Indicative"} price: ${money(option.salePrice ?? option.price)}.\n` : ""}${message || "Could you please confirm availability, final pricing and delivery?"}\n\nThank you.`;
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setStatus(
        "Enquiry copied. You can paste it into your preferred messaging app.",
      );
    } catch {
      setStatus(
        "Copy is unavailable in this browser. Select and copy the prepared text below.",
      );
    }
  }
  return (
    <div className="enquiry-form">
      <div>
        <label htmlFor="name">
          Your name <span>(optional)</span>
        </label>
        <input
          id="name"
          autoComplete="name"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setStatus("");
          }}
          placeholder="What should we call you?"
        />
      </div>
      <div>
        <label htmlFor="product">What caught your eye?</label>
        <select
          id="product"
          value={selected?.slug ?? ""}
          onChange={(e) => {
            setProduct(e.target.value);
            setVariation("");
            setChosenSize("");
            setStatus("");
          }}
        >
          <option value="">The collection, in general</option>
          {products.map((p) => (
            <option key={p.slug} value={p.slug}>
              {p.name}
              {p.concept ? " · Concept" : ""}
            </option>
          ))}
        </select>
      </div>
      {selected && option && (
        <div className="enquiry-selection">
          <div className="enquiry-options">
            <div>
              <label htmlFor="enquiry-colour">Colour</label>
              <select
                id="enquiry-colour"
                value={option.name}
                onChange={(e) => {
                  setVariation(e.target.value);
                  setStatus("");
                }}
              >
                {selected.options.map((o) => (
                  <option key={o.id} value={o.name}>
                    {o.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="enquiry-size">Size</label>
              <select
                id="enquiry-size"
                value={size}
                onChange={(e) => {
                  setChosenSize(e.target.value);
                  setStatus("");
                }}
              >
                {selected.sizes.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>
          {!selected.concept && (
            <>
              <Price price={option.price} salePrice={option.salePrice} />
              <p className="form-help">
                {selected.pricingConfirmed
                  ? "Listed price for your selection."
                  : "Illustrative price. Final pricing and availability to be confirmed."}
              </p>
            </>
          )}
          <Link className="text-link" href={itemHref(selected)}>
            View this piece ↗
          </Link>
        </div>
      )}
      <div>
        <label htmlFor="message">
          Your message <span>(optional)</span>
        </label>
        <textarea
          id="message"
          rows={4}
          value={message}
          onChange={(e) => {
            setMessage(e.target.value);
            setStatus("");
          }}
          placeholder="Ask about a colour, a size, or a piece you love…"
        />
      </div>
      <button className="button dark" onClick={copy}>
        Copy my enquiry <Arrow diagonal />
      </button>
      <p className="form-help">
        Prepare your message here. Nothing is sent or stored by this website.
      </p>
      <p className="copy-status" role="status">
        {status}
      </p>
      <details className="prepared-message" open>
        <summary>Your prepared enquiry</summary>
        <textarea
          aria-label="Prepared enquiry text"
          readOnly
          value={text}
          rows={8}
          onFocus={(e) => e.target.select()}
        />
      </details>
    </div>
  );
}
