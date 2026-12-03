"use client";

import { useEffect, useState } from "react";
import { money } from "@/data/pricing";
import { label } from "@/lib/commerce";
import { useCommerce } from "@/lib/demo-store";
import { api } from "@/lib/remote";
import {
  countryName,
  internationalBandName,
  internationalBands,
  type InternationalRates,
} from "@/lib/international-shipping";
import {
  defaultShipping,
  validShipping,
  type Dimensions,
  type PackingProfile,
} from "@/lib/shipping";

type DeliveryRequest = {
  id: string;
  email: string;
  postcode: string;
  country?: string;
  subtotal: number;
  basket: { name: string; attributes: string; sku: string; quantity: number }[];
};

export function ShippingSettings() {
  const data = useCommerce((state) => state.data);
  const connected = useCommerce((state) => state.connected);
  const commit = useCommerce((state) => state.commit);
  const saving = useCommerce((state) => state.saving);
  const [draft, setDraft] = useState(() =>
    structuredClone(data.settings.shipping ?? defaultShipping),
  );
  const [message, setMessage] = useState("");
  const [filter, setFilter] = useState("");
  const selectableProducts = data.catalogue.products.filter(
    (product) =>
      !product.archived &&
      !product.concept &&
      product.name.toLowerCase().includes(filter.toLowerCase()),
  );

  function changeProfile(id: string, value: Partial<PackingProfile>) {
    setDraft((current) => ({
      ...current,
      profiles: current.profiles.map((profile) =>
        profile.id === id ? { ...profile, ...value } : profile,
      ),
    }));
  }

  const options = draft.profiles.map((profile) => (
    <option value={profile.id} key={profile.id}>
      {profile.name}
    </option>
  ));

  return (
    <section className="shipping-settings">
      <form
        className="admin-card"
        onSubmit={async (event) => {
          event.preventDefault();
          setMessage("");
          if (!validShipping(draft)) {
            setMessage(
              "Check each profile’s name, all three dimensions and weight, and the postage rates.",
            );
            return;
          }
          if (
            draft.enabled &&
            !draft.profiles.some((profile) => profile.dimensions)
          ) {
            setMessage(
              "Measure at least one packing profile before enabling parcel pricing.",
            );
            return;
          }
          if (
            JSON.stringify(data.settings.shipping) !==
            JSON.stringify(useCommerce.getState().data.settings.shipping)
          ) {
            setMessage(
              "Delivery settings changed. Reopen Shipping before saving.",
            );
            return;
          }
          if (
            await commit({
              ...data,
              settings: { ...data.settings, shipping: draft },
            })
          )
            setMessage("Delivery settings saved.");
        }}
      >
        <h2>UK delivery profiles</h2>
        <p>
          Measure the largest item each profile covers, with its protective
          wrap. Include the box or mailer separately in packaging weight.
        </p>
        <label className="shipping-checkbox">
          <input
            type="checkbox"
            checked={draft.enabled}
            onChange={(event) =>
              setDraft({ ...draft, enabled: event.target.checked })
            }
          />
          Use Royal Mail parcel pricing at checkout
        </label>
        {!draft.enabled && (
          <p>
            The flat delivery rate applies while profiles are being measured.
          </p>
        )}
        <h3>Packing profiles</h3>
        {draft.profiles.map((profile) => (
          <details className="shipping-rule" key={profile.id}>
            <summary>
              {profile.name || "New packing profile"} ·{" "}
              {profile.dimensions?.every(Boolean) && profile.grams
                ? "Measured"
                : "Needs measurements"}
            </summary>
            <label>
              Profile name
              <input
                required
                maxLength={100}
                value={profile.name}
                onChange={(event) =>
                  changeProfile(profile.id, { name: event.target.value })
                }
              />
            </label>
            <div className="field-grid">
              {["Length", "Width", "Depth"].map((name, index) => (
                <label key={name}>
                  {name} (mm)
                  <input
                    type="number"
                    min="1"
                    max="1000"
                    step="1"
                    value={profile.dimensions?.[index] || ""}
                    onChange={(event) => {
                      const dimensions: Dimensions = [
                        ...(profile.dimensions ?? [0, 0, 0]),
                      ];
                      dimensions[index] = Number(event.target.value);
                      changeProfile(profile.id, { dimensions });
                    }}
                  />
                </label>
              ))}
              <label>
                Protected item (g)
                <input
                  type="number"
                  min="1"
                  max="20000"
                  step="1"
                  value={profile.grams || ""}
                  onChange={(event) =>
                    changeProfile(profile.id, {
                      grams: Number(event.target.value),
                      dimensions: profile.dimensions ?? [0, 0, 0],
                    })
                  }
                />
              </label>
              <label>
                Maximum units in a Small Parcel
                <input
                  required
                  type="number"
                  min="1"
                  max="20"
                  step="1"
                  value={profile.smallLimit}
                  onChange={(event) =>
                    changeProfile(profile.id, {
                      smallLimit: Number(event.target.value),
                    })
                  }
                />
              </label>
            </div>
            <label className="shipping-checkbox">
              <input
                type="checkbox"
                checked={profile.roomy}
                onChange={(event) =>
                  changeProfile(profile.id, { roomy: event.target.checked })
                }
              />{" "}
              Use Medium Parcel with another rigid item
            </label>
            <label className="shipping-checkbox">
              <input
                type="checkbox"
                checked={profile.compressible}
                onChange={(event) =>
                  changeProfile(profile.id, {
                    compressible: event.target.checked,
                  })
                }
              />{" "}
              Folds to share space with rigid items
            </label>
            <label className="shipping-checkbox">
              <input
                type="checkbox"
                checked={profile.largeLetter}
                onChange={(event) =>
                  changeProfile(profile.id, {
                    largeLetter: event.target.checked,
                  })
                }
              />{" "}
              Allow Large Letter for one item that fits
            </label>
            <button
              className="admin-button"
              type="button"
              onClick={() =>
                changeProfile(profile.id, { dimensions: null, grams: null })
              }
            >
              Clear measurements
            </button>
          </details>
        ))}
        <button
          className="admin-button"
          type="button"
          disabled={draft.profiles.length >= 100}
          onClick={() =>
            setDraft({
              ...draft,
              profiles: [
                ...draft.profiles,
                {
                  id: crypto.randomUUID(),
                  name: "New packing profile",
                  dimensions: null,
                  grams: null,
                  smallLimit: 1,
                  roomy: false,
                  compressible: false,
                  largeLetter: false,
                },
              ],
            })
          }
        >
          Add packing profile
        </button>
        <h3>Royal Mail Tracked 48 rates</h3>
        {draft.bands.map((band, index) => (
          <div className="field-grid shipping-rate" key={band.id}>
            <label>
              {band.name} up to {band.maxGrams / 1000} kg (£)
              <input
                type="number"
                required
                min="0.01"
                max="1000"
                step="0.01"
                value={band.price / 100}
                onChange={(event) => {
                  const price = Math.round(Number(event.target.value) * 100);
                  setDraft({
                    ...draft,
                    bands: draft.bands.map((item, i) =>
                      i === index ? { ...item, price } : item,
                    ),
                  });
                }}
              />
            </label>
            <label>
              Packaging (g)
              <input
                type="number"
                required
                min="1"
                max="1000"
                step="1"
                value={band.packagingGrams}
                onChange={(event) => {
                  const packagingGrams = Number(event.target.value);
                  setDraft({
                    ...draft,
                    bands: draft.bands.map((item, i) =>
                      i === index ? { ...item, packagingGrams } : item,
                    ),
                  });
                }}
              />
            </label>
          </div>
        ))}
        <h3>Product assignments</h3>
        <label>
          Find a product
          <input
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
          />
        </label>
        {selectableProducts.map((product) => (
          <details className="shipping-rule" key={product.slug}>
            <summary>
              {product.name} ·{" "}
              {draft.profiles.find(
                (profile) => profile.id === draft.products[product.slug],
              )?.name ?? "Unassigned"}
            </summary>
            <label>
              Product profile
              <select
                value={draft.products[product.slug] ?? ""}
                onChange={(event) => {
                  const products = { ...draft.products };
                  if (event.target.value)
                    products[product.slug] = event.target.value;
                  else delete products[product.slug];
                  setDraft({ ...draft, products });
                }}
              >
                <option value="">Request a quote</option>
                {options}
              </select>
            </label>
            {product.combinations?.map((variant) => (
              <label key={variant.id}>
                {label(variant)}
                <select
                  value={draft.variants[product.slug]?.[variant.id] ?? ""}
                  onChange={(event) => {
                    const assignments = { ...draft.variants[product.slug] };
                    if (event.target.value)
                      assignments[variant.id] = event.target.value;
                    else delete assignments[variant.id];
                    setDraft({
                      ...draft,
                      variants: {
                        ...draft.variants,
                        [product.slug]: assignments,
                      },
                    });
                  }}
                >
                  <option value="">Use product profile</option>
                  {options}
                </select>
              </label>
            ))}
          </details>
        ))}
        <button className="admin-button primary" disabled={saving}>
          Save delivery settings
        </button>
        {message && <p role="status">{message}</p>}
      </form>
      {connected && (
        <div>
          {data.settings.internationalShipping && (
            <InternationalDestinations
              rates={data.settings.internationalShipping}
            />
          )}
          <DeliveryRequests />
        </div>
      )}
    </section>
  );
}

function InternationalDestinations({ rates }: { rates: InternationalRates }) {
  const [country, setCountry] = useState("ZA");
  const [status, setStatus] = useState("");
  const saving = useCommerce((state) => state.saving);
  const destination = rates.countries[country];
  const options = Object.keys(rates.countries)
    .map((code) => ({ code, name: countryName(code) }))
    .sort((a, b) => a.name.localeCompare(b.name));
  const preview =
    destination &&
    internationalBands(
      {
        ...rates,
        countries: {
          [country]: { ...destination, paused: false, review: false },
        },
      },
      country,
    );
  return (
    <section className="admin-card">
      <h2>International destinations</h2>
      <p>
        Published online Royal Mail rates. Free delivery applies to UK orders
        only.
      </p>
      <label>
        Delivery country
        <select
          value={country}
          onChange={(event) => {
            setCountry(event.target.value);
            setStatus("");
          }}
        >
          {options.map(({ code, name }) => (
            <option key={code} value={code}>
              {name}
            </option>
          ))}
        </select>
      </label>
      {destination && (
        <>
          <p>
            {destination.review
              ? "Quote required for customs or service review."
              : destination.paused
                ? "Automatic checkout paused."
                : "Automatic checkout available."}
          </p>
          <details className="shipping-rule">
            <summary>View postage rates</summary>
            <ul>
              {preview &&
                [...preview]
                  .sort(
                    (a, b) =>
                      a.id.split("-")[1].localeCompare(b.id.split("-")[1]) ||
                      a.maxGrams - b.maxGrams,
                  )
                  .map((band) => (
                    <li key={band.id}>
                      {internationalBandName(band.id)} · {money(band.price)}
                    </li>
                  ))}
            </ul>
          </details>
          {!destination.review && (
            <button
              type="button"
              className="admin-button"
              disabled={saving}
              onClick={async () => {
                const { data, commit } = useCommerce.getState();
                const current = data.settings.internationalShipping;
                if (
                  !current?.countries[country] ||
                  current.countries[country].review
                )
                  return;
                const paused = !current.countries[country].paused;
                if (
                  await commit({
                    ...data,
                    settings: {
                      ...data.settings,
                      internationalShipping: {
                        ...current,
                        countries: {
                          ...current.countries,
                          [country]: { ...current.countries[country], paused },
                        },
                      },
                    },
                  })
                )
                  setStatus(
                    paused
                      ? "Automatic checkout paused."
                      : "Automatic checkout enabled.",
                  );
              }}
            >
              {destination.paused
                ? "Enable automatic checkout"
                : "Pause automatic checkout"}
            </button>
          )}
        </>
      )}
      {status && <p role="status">{status}</p>}
    </section>
  );
}

function DeliveryRequests() {
  const [requests, setRequests] = useState<DeliveryRequest[]>([]);
  const [status, setStatus] = useState("");
  useEffect(() => {
    api("/api/delivery-requests")
      .then(setRequests)
      .catch((error) => setStatus(error.message));
  }, []);
  return (
    <section className="admin-card">
      <h2>Delivery quote requests</h2>
      <p>
        Reply with the postage and service before arranging payment. Orders from
        £100 qualify for free delivery in the UK if the basket can ship.
      </p>
      {status && <p role="status">{status}</p>}
      {!requests.length && !status && <p>No open requests.</p>}
      {requests.map((request) => (
        <details className="shipping-rule" key={request.id}>
          <summary>
            {countryName(request.country ?? "GB")}
            {request.postcode ? ` · ${request.postcode}` : ""} ·{" "}
            {money(request.subtotal)} · {request.email}
          </summary>
          <ul>
            {request.basket.map((item) => (
              <li key={item.sku}>
                {item.quantity} × {item.name} · {item.attributes} · {item.sku}
              </li>
            ))}
          </ul>
          <a
            className="admin-button"
            href={`mailto:${encodeURIComponent(request.email)}?subject=MarvDeluxe%20delivery%20quote`}
          >
            Reply by email
          </a>
          <button
            className="admin-button"
            type="button"
            onClick={async () => {
              try {
                await api("/api/delivery-requests", {
                  method: "PATCH",
                  body: JSON.stringify({ id: request.id }),
                });
                setRequests((current) =>
                  current.filter((item) => item.id !== request.id),
                );
              } catch (error) {
                setStatus(
                  error instanceof Error
                    ? error.message
                    : "Could not resolve request.",
                );
              }
            }}
          >
            Mark resolved
          </button>
        </details>
      ))}
    </section>
  );
}
