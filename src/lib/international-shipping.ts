import type { ParcelBand } from "./shipping";

export type InternationalRates = {
  version: string;
  countries: Record<
    string,
    {
      small: string;
      medium: string;
      letter: string;
      review?: boolean;
      paused?: boolean;
      maxMedium?: number;
    }
  >;
  small: Record<string, number[]>;
  medium: Record<string, number[]>;
  letter: Record<string, number[]>;
};

const regionNames = new Intl.DisplayNames(["en-GB"], { type: "region" });
export const countryName = (code: string) => regionNames.of(code) ?? code;

const parcelWeights = {
  letter: [100, 250, 500, 750],
  small: [250, 500, 750, 1000, 1250, 1500, 2000],
  medium: [1000, 2000, 3000, 4000, 5000, 7500, 10000, 15000, 20000],
};
const parcelLimits = {
  letter: {
    dimensions: [353, 250, 25],
    packagingGrams: 30,
    name: "Large Letter",
    largeLetter: true,
  },
  small: {
    dimensions: [600, 600, 600],
    packagingGrams: 150,
    name: "Parcel",
    maxCombinedMm: 899,
  },
  medium: {
    dimensions: [610, 460, 460],
    packagingGrams: 300,
    name: "Tracked Heavier",
  },
} satisfies Record<
  keyof typeof parcelWeights,
  Omit<ParcelBand, "id" | "price" | "maxGrams">
>;

export function internationalBands(
  rates: InternationalRates,
  country: string,
): ParcelBand[] {
  const destination = rates.countries[country];
  if (!destination || destination.review || destination.paused) return [];
  return (["letter", "small", "medium"] as const)
    .flatMap((format) =>
      parcelWeights[format].flatMap((maxGrams, index) => {
        if (
          format === "medium" &&
          destination.maxMedium &&
          maxGrams > destination.maxMedium
        )
          return [];
        const price = rates[format][destination[format]]?.[index];
        return price
          ? [
              {
                ...parcelLimits[format],
                id: `int-${format}-${maxGrams}`,
                maxGrams,
                price,
              },
            ]
          : [];
      }),
    )
    .sort((a, b) => a.price - b.price);
}

// Destinations the store does not currently serve, including manual quotes.
const unavailableDestinations = new Set(["AQ", "BV", "CU", "IR", "KP", "RU", "SY"]);

export function isAvailableDestination(rates: InternationalRates, code: string) {
  return Object.hasOwn(rates.countries, code) &&
    !unavailableDestinations.has(code) &&
    !rates.countries[code].paused;
}

export function shippingCountry(
  input: unknown,
  rates?: InternationalRates,
): string | null {
  if (input === undefined || input === "GB") return "GB";
  return typeof input === "string" &&
    /^[A-Z]{2}$/.test(input) &&
    rates &&
    isAvailableDestination(rates, input)
    ? input
    : null;
}

export function internationalBandName(id: string) {
  const match = /^int-(letter|small|medium)-(\d+)$/.exec(id);
  if (!match) return undefined;
  const format = match[1] as keyof typeof parcelLimits;
  return `${parcelLimits[format].name} · up to ${Number(match[2]) / 1000} kg`;
}

export function validInternationalRates(rates: InternationalRates) {
  const isRecord = (value: unknown) =>
    !!value && typeof value === "object" && !Array.isArray(value);
  if (
    !isRecord(rates) ||
    typeof rates.version !== "string" ||
    !rates.version ||
    !isRecord(rates.countries)
  )
    return false;
  const formats = ["letter", "small", "medium"] as const;
  if (
    !formats.every(
      (format) =>
        isRecord(rates[format]) &&
        Object.values(rates[format]).every(
          (prices) =>
            Array.isArray(prices) &&
            prices.length === parcelWeights[format].length &&
            prices.every(
              (price) =>
                Number.isSafeInteger(price) && price > 0 && price <= 100000,
            ),
        ),
    )
  )
    return false;
  return Object.entries(rates.countries).every(
    ([code, destination]) =>
      /^[A-Z]{2}$/.test(code) &&
      code !== "GB" &&
      isRecord(destination) &&
      formats.every(
        (format) =>
          typeof destination[format] === "string" &&
          Object.hasOwn(rates[format], destination[format]),
      ) &&
      (destination.maxMedium === undefined ||
        (Number.isSafeInteger(destination.maxMedium) &&
          destination.maxMedium > 0 &&
          destination.maxMedium <= 20000)) &&
      (destination.review === undefined ||
        typeof destination.review === "boolean") &&
      (destination.paused === undefined ||
        typeof destination.paused === "boolean"),
  );
}
