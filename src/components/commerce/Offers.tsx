import { useRef, useState } from "react";
import type { StoreProduct } from "@/data/store";
import { money } from "@/data/pricing";
import {
  discountTargets,
  isIndividualDiscount,
  productDiscountId,
  productPricing,
  type Discount,
} from "@/lib/commerce";
import { useCommerce } from "@/lib/demo-store";
import { MediaImage, WorkspacePrice } from "./Shared";
import { ProductTile } from "./ProductTile";
import { Overlay } from "./Overlay";

function displayValue(offer: Discount) {
  return String(offer.kind === "percent" ? offer.value : offer.value / 100);
}

function discountAmount(kind: Discount["kind"], raw: string) {
  const amount = Number(raw);
  if (
    !Number.isFinite(amount) ||
    amount < 0 ||
    (kind === "percent" && amount > 100)
  )
    return;
  const pence = Math.round(amount * 100);
  if (pence > 2147483647 || Math.abs(amount * 100 - pence) > 0.000001) return;
  return kind === "percent" ? pence / 100 : pence;
}

function DiscountFields({
  kind,
  amount,
  onKind,
  onAmount,
}: {
  kind: Discount["kind"];
  amount: string;
  onKind: (value: Discount["kind"]) => void;
  onAmount: (value: string) => void;
}) {
  return (
    <>
      <label>
        Discount type
        <select
          value={kind}
          onChange={(event) => onKind(event.target.value as Discount["kind"])}
        >
          <option value="percent">Percentage</option>
          <option value="fixed">Fixed amount (£)</option>
        </select>
      </label>
      <label>
        {kind === "percent" ? "Percentage off" : "Amount off (£)"}
        <input
          type="number"
          min="0"
          step="0.01"
          max={kind === "percent" ? "100" : undefined}
          placeholder="0"
          value={amount}
          onChange={(event) => onAmount(event.target.value)}
        />
      </label>
    </>
  );
}

export function ProductDiscount({
  product,
  onClose,
}: {
  product: StoreProduct;
  onClose: () => void;
}) {
  const offers = useCommerce((state) => state.data.discounts);
  const saving = useCommerce((state) => state.saving);
  const revision = useRef(useCommerce.getState().revision);
  const offerId = productDiscountId(product.slug);
  const [existing] = useState(() =>
    offers.find((offer) => offer.id === offerId),
  );
  const [kind, setKind] = useState<Discount["kind"]>(
    existing?.kind ?? "percent",
  );
  const [amount, setAmount] = useState(existing ? displayValue(existing) : "");
  const [edited, setEdited] = useState(false);
  const [error, setError] = useState("");
  const value = discountAmount(kind, amount);
  const offer: Discount = {
    id: offerId,
    name: existing?.name ?? product.name,
    target: "products",
    category: "",
    products: [product.slug],
    kind,
    value: value ?? 0,
    enabled: true,
  };
  const otherOffers = offers.filter((item) => item.id !== offer.id);
  const preview = productPricing(
    product,
    value && (edited || existing?.enabled)
      ? [...otherOffers, offer]
      : otherOffers,
  );
  const close = () => {
    if (
      !saving &&
      (!edited || window.confirm("Discard unsaved discount changes?"))
    )
      onClose();
  };

  async function save(turnOff = false) {
    const state = useCommerce.getState();
    setError("");
    if (state.saving) return;
    if (!turnOff && value === undefined) {
      setError("Enter a valid discount amount.");
      return;
    }
    if (
      !state.data.catalogue.products.some((item) => item.slug === product.slug)
    ) {
      setError("This product is no longer in the catalogue.");
      return;
    }
    if ((turnOff || !value) && !existing) {
      onClose();
      return;
    }
    const discounts = state.data.discounts.filter(
      (item) => item.id !== offer.id,
    );
    if (!turnOff && value) discounts.push(offer);
    if (await state.commit({ ...state.data, discounts }, revision.current))
      onClose();
    else setError(useCommerce.getState().error);
  }

  return (
    <Overlay
      title="Product discount"
      width="small"
      showError={false}
      onClose={close}
    >
      <form
        className="workspace-compact-form"
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <div className="admin-section-head workspace-dialog-heading">
          <h2>Product discount</h2>
          <button
            type="button"
            className="icon-button"
            aria-label="Close discount"
            onClick={close}
          >
            ×
          </button>
        </div>
        <div className="workspace-product-identity">
          <MediaImage src={product.image} />
          <strong>{product.name}</strong>
        </div>
        {existing && !existing.enabled && !edited && (
          <p className="admin-hint">This discount is paused.</p>
        )}
        <div className="field-grid">
          <DiscountFields
            kind={kind}
            amount={amount}
            onKind={(next) => {
              setKind(next);
              setAmount("");
              setEdited(true);
            }}
            onAmount={(next) => {
              setAmount(next);
              setEdited(true);
            }}
          />
        </div>
        <div className="workspace-discount-price">
          <span>Storefront price</span>
          <WorkspacePrice {...preview} />
        </div>
        <p className="admin-hint">
          Enter 0 to turn off this product discount. Other active offers still
          apply.
        </p>
        {error && (
          <p className="commerce-alert workspace-feedback" role="alert">
            {error}
          </p>
        )}
        <div className="workspace-footer">
          {existing && (
            <button
              type="button"
              className="admin-button danger workspace-turn-off"
              disabled={saving}
              onClick={() => void save(true)}
            >
              Turn off
            </button>
          )}
          <button type="button" className="admin-button" onClick={close}>
            Cancel
          </button>
          <button
            type="submit"
            className="admin-button primary"
            disabled={saving}
          >
            {saving
              ? "Saving…"
              : existing && !existing.enabled
                ? "Enable discount"
                : "Save discount"}
          </button>
        </div>
      </form>
    </Overlay>
  );
}

export function Discounts({
  onEditIndividual,
}: {
  onEditIndividual: (product: StoreProduct) => void;
}) {
  const offers = useCommerce((state) => state.data.discounts);
  const { categories, products } = useCommerce((state) => state.data.catalogue);
  const saving = useCommerce((state) => state.saving);
  const [draft, setDraft] = useState<Discount | null>(null);
  const [error, setError] = useState("");
  const individualOffers = new Map<string, Discount>();
  const collectiveOffers: Discount[] = [];
  for (const offer of offers) {
    if (isIndividualDiscount(offer))
      individualOffers.set(offer.products[0], offer);
    else collectiveOffers.push(offer);
  }
  const discountedProducts = products.filter((product) =>
    individualOffers.has(product.slug),
  );

  async function changeOffers(update: (current: Discount[]) => Discount[]) {
    const state = useCommerce.getState();
    setError("");
    if (
      !(await state.commit(
        { ...state.data, discounts: update(state.data.discounts) },
        state.revision,
      ))
    ) {
      setError(useCommerce.getState().error);
    }
  }

  return (
    <>
      <section
        className="admin-card admin-products workspace-individual-offers"
        aria-labelledby="individual-discounts"
      >
        <div className="admin-section-head">
          <h2 id="individual-discounts">Individual discounts</h2>
        </div>
        {discountedProducts.length ? (
          <ul className="admin-product-grid">
            {discountedProducts.map((product) => {
              const offer = individualOffers.get(product.slug)!;
              const amount =
                offer.kind === "percent"
                  ? `${offer.value}%`
                  : money(offer.value);
              return (
                <ProductTile
                  key={product.slug}
                  product={product}
                  category={
                    categories.find(
                      (category) => category.id === product.category,
                    )?.name
                  }
                  openLabel={`Edit discount for ${product.name}`}
                  onOpen={() => onEditIndividual(product)}
                  footer={
                    <div className="admin-product-pricing">
                      <div className="admin-product-state">
                        <span className="admin-badge discount-source">
                          {amount} off{offer.enabled ? "" : " · Paused"}
                        </span>
                        <WorkspacePrice {...productPricing(product, [offer])} />
                      </div>
                      <button
                        type="button"
                        className="text-link"
                        onClick={() => onEditIndividual(product)}
                      >
                        Edit discount
                      </button>
                    </div>
                  }
                />
              );
            })}
          </ul>
        ) : (
          <p className="admin-hint">
            Set an individual discount from the Products menu.
          </p>
        )}
      </section>
      <section aria-labelledby="collective-offers">
        <div className="admin-section-head workspace-offers-heading">
          <h2 id="collective-offers">Collective offers</h2>
          <button
            className="admin-button primary"
            onClick={() =>
              setDraft({
                id: crypto.randomUUID(),
                name: "",
                kind: "percent",
                value: 10,
                target: "category",
                category:
                  categories.find((category) => !category.archived)?.id ?? "",
                products: [],
                enabled: true,
              })
            }
          >
            + Create offer
          </button>
        </div>
        {error && (
          <p className="commerce-alert" role="alert">
            {error}
          </p>
        )}
        <div className="discount-grid">
          {collectiveOffers.map((offer) => (
            <article className="admin-card discount-card" key={offer.id}>
              <div className="admin-section-head">
                <h2>{offer.name}</h2>
                <span
                  className={`admin-badge ${offer.enabled ? "success" : ""}`}
                >
                  {offer.enabled ? "Active" : "Paused"}
                </span>
              </div>
              <strong>
                {offer.kind === "percent"
                  ? `${offer.value}%`
                  : money(offer.value)}{" "}
                off
              </strong>
              <p>
                {offer.target === "all"
                  ? "All products"
                  : offer.target === "category"
                    ? categories.find(
                        (category) => category.id === offer.category,
                      )?.name
                    : `${offer.products.length} selected products`}
              </p>
              <div className="row-actions">
                <button
                  className="text-link"
                  disabled={saving}
                  onClick={() => setDraft(offer)}
                >
                  Edit
                </button>
                <button
                  className="text-link"
                  disabled={saving}
                  onClick={() =>
                    void changeOffers((current) =>
                      current.map((item) =>
                        item.id === offer.id
                          ? { ...item, enabled: !item.enabled }
                          : item,
                      ),
                    )
                  }
                >
                  {offer.enabled ? "Pause" : "Enable"}
                </button>
                <button
                  className="text-link danger"
                  disabled={saving}
                  onClick={() => {
                    if (window.confirm("Delete this offer?"))
                      void changeOffers((current) =>
                        current.filter((item) => item.id !== offer.id),
                      );
                  }}
                >
                  Delete
                </button>
              </div>
            </article>
          ))}
        </div>
        {!collectiveOffers.length && (
          <p className="admin-hint">No collective offers yet.</p>
        )}
      </section>
      {draft && <OfferEditor initial={draft} onClose={() => setDraft(null)} />}
    </>
  );
}

function OfferEditor({
  initial,
  onClose,
}: {
  initial: Discount;
  onClose: () => void;
}) {
  const catalogue = useCommerce((state) => state.data.catalogue);
  const offers = useCommerce((state) => state.data.discounts);
  const saving = useCommerce((state) => state.saving);
  const revision = useRef(useCommerce.getState().revision);
  const [draft, setDraft] = useState(initial);
  const [amount, setAmount] = useState(displayValue(initial));
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const editing = offers.some((offer) => offer.id === initial.id);
  const value = discountAmount(draft.kind, amount);
  const proposed = { ...draft, value: value ?? 0 };
  const currentOffers = offers.filter((offer) => offer.id !== draft.id);
  const previewOffers = value ? [...currentOffers, proposed] : currentOffers;
  const choices = catalogue.products.filter(
    (product) =>
      !product.concept &&
      (!product.archived || draft.products.includes(product.slug)) &&
      (draft.target === "products" || discountTargets(draft, product)) &&
      (!query.trim() ||
        product.name.toLowerCase().includes(query.trim().toLowerCase())),
  );
  const categories = catalogue.categories.filter(
    (category) => !category.archived || category.id === draft.category,
  );
  const close = () => {
    if (
      !saving &&
      ((draft === initial && amount === displayValue(initial)) ||
        window.confirm("Discard unsaved offer changes?"))
    )
      onClose();
  };

  return (
    <Overlay
      title={editing ? "Edit offer" : "Create offer"}
      showError={false}
      onClose={close}
    >
      <form
        className="workspace-compact-form"
        onSubmit={async (event) => {
          event.preventDefault();
          setError("");
          if (!draft.name.trim()) {
            setError("Enter an offer name.");
            return;
          }
          if (!value) {
            setError("Enter a discount greater than zero.");
            return;
          }
          if (draft.target === "products" && !draft.products.length) {
            setError("Select at least one product.");
            return;
          }
          if (
            draft.target === "category" &&
            !catalogue.categories.some(
              (category) => category.id === draft.category,
            )
          ) {
            setError("Choose a category.");
            return;
          }
          const state = useCommerce.getState();
          const offer = {
            ...proposed,
            name: draft.name.trim(),
            category: draft.target === "category" ? draft.category : "",
            products: draft.target === "products" ? draft.products : [],
          };
          const discounts = state.data.discounts.some(
            (item) => item.id === offer.id,
          )
            ? state.data.discounts.map((item) =>
                item.id === offer.id ? offer : item,
              )
            : [...state.data.discounts, offer];
          if (
            await state.commit({ ...state.data, discounts }, revision.current)
          )
            onClose();
          else setError(useCommerce.getState().error);
        }}
      >
        <div className="admin-section-head workspace-dialog-heading">
          <h2>{editing ? "Edit offer" : "Create offer"}</h2>
          <button
            type="button"
            className="icon-button"
            aria-label="Close offer editor"
            onClick={close}
          >
            ×
          </button>
        </div>
        <div className="workspace-offer-fields">
          <label>
            Offer name
            <input
              required
              value={draft.name}
              onChange={(event) =>
                setDraft({ ...draft, name: event.target.value })
              }
            />
          </label>
          <DiscountFields
            kind={draft.kind}
            amount={amount}
            onKind={(kind) => {
              setDraft({ ...draft, kind });
              setAmount("");
            }}
            onAmount={setAmount}
          />
        </div>
        <div className="workspace-scope" role="group" aria-label="Apply to">
          {(
            [
              ["all", "All products"],
              ["category", "Entire category"],
              ["products", "Selected products"],
            ] as const
          ).map(([id, title]) => (
            <button
              key={id}
              type="button"
              className="admin-button"
              aria-pressed={draft.target === id}
              onClick={() => {
                setQuery("");
                setDraft({
                  ...draft,
                  target: id,
                  category: draft.category || categories[0]?.id || "",
                });
              }}
            >
              {title}
            </button>
          ))}
        </div>
        {draft.target === "category" && (
          <label>
            Category
            <select
              value={draft.category}
              onChange={(event) =>
                setDraft({ ...draft, category: event.target.value })
              }
            >
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </label>
        )}
        {draft.target === "products" && (
          <div className="admin-section-head workspace-picker-head">
            <input
              type="search"
              aria-label="Search offer products"
              placeholder="Find a product…"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
            <span className="admin-badge">
              {draft.products.length} selected
            </span>
          </div>
        )}
        <div className="workspace-offer-categories">
          {catalogue.categories.map((category) => {
            const products = choices.filter(
              (product) => product.category === category.id,
            );
            if (!products.length) return null;
            return (
              <section key={category.id}>
                <h3>{category.name}</h3>
                <div className="workspace-offer-products">
                  {products.map((product) => {
                    const selected = discountTargets(draft, product);
                    const price = productPricing(
                      product,
                      selected ? previewOffers : currentOffers,
                    );
                    const content = (
                      <>
                        <MediaImage src={product.image} loading="lazy" />
                        <span>
                          <strong>{product.name}</strong>
                          <WorkspacePrice {...price} />
                        </span>
                      </>
                    );
                    return draft.target === "products" ? (
                      <label
                        key={product.slug}
                        className="workspace-offer-product"
                        data-selected={selected}
                      >
                        {content}
                        <input
                          type="checkbox"
                          checked={selected}
                          aria-label={`Include ${product.name}`}
                          onChange={() =>
                            setDraft({
                              ...draft,
                              products: selected
                                ? draft.products.filter(
                                    (id) => id !== product.slug,
                                  )
                                : [...draft.products, product.slug],
                            })
                          }
                        />
                      </label>
                    ) : (
                      <div
                        key={product.slug}
                        className="workspace-offer-product"
                      >
                        {content}
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
          {!choices.length && <p className="admin-hint">No products match.</p>}
        </div>
        <p className="admin-hint">
          Previews show the lowest applicable price. Offers never stack.
        </p>
        <label className="admin-check workspace-enable">
          <input
            type="checkbox"
            checked={draft.enabled}
            onChange={(event) =>
              setDraft({ ...draft, enabled: event.target.checked })
            }
          />{" "}
          Offer enabled
        </label>
        {error && (
          <p className="commerce-alert workspace-feedback" role="alert">
            {error}
          </p>
        )}
        <div className="workspace-footer">
          <button type="button" className="admin-button" onClick={close}>
            Cancel
          </button>
          <button
            type="submit"
            className="admin-button primary"
            disabled={saving}
          >
            {saving ? "Saving…" : "Save offer"}
          </button>
        </div>
      </form>
    </Overlay>
  );
}
