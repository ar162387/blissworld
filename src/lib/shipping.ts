export type Dimensions = [number, number, number];
export type PackingProfile = {
  id: string;
  name: string;
  dimensions: Dimensions | null;
  grams: number | null;
  smallLimit: number;
  roomy: boolean;
  compressible: boolean;
  largeLetter: boolean;
};
export type ParcelBand = {
  id: string;
  name: string;
  dimensions: Dimensions;
  maxGrams: number;
  packagingGrams: number;
  price: number;
  largeLetter?: boolean;
  maxCombinedMm?: number;
};
export type ShippingPolicy = {
  enabled: boolean;
  profiles: PackingProfile[];
  bands: ParcelBand[];
  products: Record<string, string>;
  variants: Record<string, Record<string, string>>;
};
type BasketLine = { productId: string; variantId: string; quantity: number };
export type DeliveryParcel = {
  band: string;
  items: BasketLine[];
};
export type DeliveryQuote =
  | { kind: "manual" }
  | {
      kind: "parcel";
      band: string;
      name: string;
      price: number;
      parcels?: DeliveryParcel[];
    };

export const maxDeliveryParcels = 20;

const profile = (
  id: string,
  name: string,
  smallLimit = 1,
  roomy = false,
  compressible = false,
  largeLetter = false,
): PackingProfile => ({
  id,
  name,
  dimensions: null,
  grams: null,
  smallLimit,
  roomy,
  compressible,
  largeLetter,
});

export const defaultShipping: ShippingPolicy = {
  enabled: false,
  profiles: [
    profile("compact-bag", "Compact handbag", 2),
    profile("structured-bag", "Structured handbag", 1, true),
    profile("large-bag", "Larger handbag", 1, true),
    profile("backpack", "Backpack", 1, true),
    profile("bottle", "Standard bottle", 2),
    profile("tumbler", "Handled tumbler", 1, true),
    profile("clothing", "Foldable clothing", 2, false, true, true),
  ],
  bands: [
    {
      id: "large-letter",
      name: "Large Letter",
      dimensions: [353, 250, 25],
      maxGrams: 1000,
      packagingGrams: 30,
      price: 290,
    },
    {
      id: "small-parcel",
      name: "Small Parcel",
      dimensions: [450, 350, 160],
      maxGrams: 2000,
      packagingGrams: 150,
      price: 375,
    },
    {
      id: "medium-2kg",
      name: "Medium Parcel",
      dimensions: [610, 460, 460],
      maxGrams: 2000,
      packagingGrams: 300,
      price: 570,
    },
    {
      id: "medium-10kg",
      name: "Medium Parcel",
      dimensions: [610, 460, 460],
      maxGrams: 10000,
      packagingGrams: 300,
      price: 755,
    },
    {
      id: "medium-20kg",
      name: "Medium Parcel",
      dimensions: [610, 460, 460],
      maxGrams: 20000,
      packagingGrams: 300,
      price: 1225,
    },
  ],
  products: {
    "burgundy-shoulder": "compact-bag",
    "chain-flap-bag": "compact-bag",
    "horseshoe-chain-bag": "compact-bag",
    "double-clasp-saddle-bag": "compact-bag",
    "ivory-top-handle": "structured-bag",
    "black-top-handle": "structured-bag",
    "teal-handbag": "structured-bag",
    "bar-clasp-satchel": "structured-bag",
    "monogram-satchel": "structured-bag",
    "turnlock-satchel": "structured-bag",
    "heart-charm-satchel": "structured-bag",
    "tan-tote": "large-bag",
    "belted-top-handle": "large-bag",
    "panelled-shoulder-bag": "large-bag",
    "contrast-trim-satchel": "large-bag",
    "lavender-backpack": "backpack",
    "dino-backpack": "backpack",
    "printed-screw-top-sports-bottle": "bottle",
    "doodle-carry-handle-bottle": "bottle",
    "lavender-strap-bottle": "bottle",
    "colour-pop-latch-bottle": "bottle",
    "charcoal-doodle-dome-bottle": "bottle",
    "work-hard-gradient-bottle": "bottle",
    "stanley-handled-tumbler": "tumbler",
    "red-tracksuit": "clothing",
  },
  variants: {},
};

export function profileFor(
  policy: ShippingPolicy,
  product: string,
  variant?: string,
) {
  return (
    (variant ? policy.variants[product]?.[variant] : undefined) ??
    policy.products[product]
  );
}

const orientations = [
  [0, 1, 2],
  [0, 2, 1],
  [1, 0, 2],
  [1, 2, 0],
  [2, 0, 1],
  [2, 1, 0],
] as const;
type PackedLine = BasketLine & {
  item: PackingProfile & { dimensions: Dimensions; grams: number };
};

// Try stacking along each axis. Every protected item gets its own rectangular space.
// A combination the stack cannot prove fits can use a larger band or another parcel.
function fitsStack(lines: PackedLine[], capacity: Dimensions) {
  return capacity.some((limit, axis) => {
    let occupied = 0;
    for (const { item, quantity } of lines) {
      const steps = orientations
        .filter((rotation) =>
          capacity.every(
            (size, dimension) =>
              dimension === axis ||
              item.dimensions[rotation[dimension]] <= size,
          ),
        )
        .map((rotation) => item.dimensions[rotation[axis]]);
      if (!steps.length) return false;
      occupied += Math.min(...steps) * quantity;
    }
    return occupied <= limit;
  });
}

export function quoteDelivery(
  policy: ShippingPolicy,
  basket: BasketLine[],
  free: boolean,
): DeliveryQuote {
  if (!basket.length) return { kind: "manual" };
  const profiles = new Map(policy.profiles.map((item) => [item.id, item]));
  const lines: PackedLine[] = [];
  for (const line of basket) {
    if (
      !Number.isSafeInteger(line.quantity) ||
      line.quantity < 1 ||
      line.quantity > 99
    )
      return { kind: "manual" };
    const item = profiles.get(
      profileFor(policy, line.productId, line.variantId),
    );
    if (!item?.dimensions || item.grams === null) return { kind: "manual" };
    lines.push({
      ...line,
      item: { ...item, dimensions: item.dimensions, grams: item.grams },
    });
  }
  const band = parcelBand(policy, lines);
  if (band)
    return {
      kind: "parcel",
      band: band.id,
      name: band.name,
      price: free ? 0 : band.price,
    };

  const parcels: { band: ParcelBand; lines: PackedLine[] }[] = [];
  const volume = ({ item }: PackedLine) =>
    item.dimensions[0] * item.dimensions[1] * item.dimensions[2];
  lines.sort(
    (a, b) =>
      volume(b) - volume(a) ||
      b.item.grams - a.item.grams ||
      a.productId.localeCompare(b.productId) ||
      a.variantId.localeCompare(b.variantId),
  );
  for (const line of lines) {
    const unit = { ...line, quantity: 1 };
    const single = parcelBand(policy, [unit]);
    if (!single) return { kind: "manual" };
    for (let remaining = line.quantity; remaining > 0; remaining--) {
      let destination: { band: ParcelBand; lines: PackedLine[] } | undefined;
      let destinationBand = single;
      let extraCost =
        parcels.length < maxDeliveryParcels ? single.price : Infinity;
      for (const parcel of parcels) {
        const next = parcelBand(policy, [...parcel.lines, unit]);
        if (!next) continue;
        const increase = next.price - parcel.band.price;
        if (increase < extraCost || (increase === extraCost && !destination)) {
          destination = parcel;
          destinationBand = next;
          extraCost = increase;
        }
      }
      if (destination) {
        destination.band = destinationBand;
        const previous = destination.lines.find(
          (item) =>
            item.productId === line.productId &&
            item.variantId === line.variantId,
        );
        if (previous) previous.quantity++;
        else destination.lines.push({ ...unit });
      } else {
        if (parcels.length >= maxDeliveryParcels) return { kind: "manual" };
        parcels.push({ band: single, lines: [{ ...unit }] });
      }
    }
  }
  return {
    kind: "parcel",
    band: "multiple",
    name: `${parcels.length} parcels`,
    price: free
      ? 0
      : parcels.reduce((total, parcel) => total + parcel.band.price, 0),
    parcels: parcels.map((parcel) => ({
      band: parcel.band.id,
      items: parcel.lines.map(({ productId, variantId, quantity }) => ({
        productId,
        variantId,
        quantity,
      })),
    })),
  };
}

function parcelBand(policy: ShippingPolicy, lines: PackedLine[]) {
  const counts = new Map<string, number>();
  let units = 0,
    rigidUnits = 0,
    grams = 0;
  for (const { item, quantity } of lines) {
    counts.set(item.id, (counts.get(item.id) ?? 0) + quantity);
    units += quantity;
    rigidUnits += item.compressible ? 0 : quantity;
    grams += item.grams * quantity;
  }
  const needsMedium = lines.some(
    ({ item }) =>
      (counts.get(item.id) ?? 0) > item.smallLimit ||
      (item.roomy && rigidUnits > 1),
  );
  return policy.bands.find((band) => {
    const largeLetter = band.id === "large-letter" || band.largeLetter;
    if (
      largeLetter &&
      (units !== 1 || !lines[0]?.item.largeLetter)
    )
      return false;
    if (band.id === "small-parcel" && needsMedium) return false;
    // Allow for the mailer or box walls. Profile dimensions include each item's wrap.
    const capacity: Dimensions = band.dimensions.map(
      (size) => size - (largeLetter ? 2 : 10),
    ) as Dimensions;
    if (grams + band.packagingGrams > band.maxGrams) return false;
    return band.maxCombinedMm
      ? fitsCombinedLimit(lines, capacity[0], band.maxCombinedMm - 30)
      : fitsStack(lines, capacity);
  });
}

// A feasible stack's two fixed dimensions come from an item's rotated footprint.
function fitsCombinedLimit(lines: PackedLine[], longest: number, combined: number) {
  const widths = [...new Set(lines.flatMap(line => line.item.dimensions))].sort((a, b) => a - b);
  for (const [index, width] of widths.entries()) {
    for (const height of widths.slice(index)) {
      const length = Math.min(longest, combined - width - height);
      if (length > 0 && height <= longest && fitsStack(lines, [length, width, height])) return true;
    }
  }
  return false;
}

const positiveInteger = (value: unknown, max: number) =>
  Number.isSafeInteger(value) && Number(value) > 0 && Number(value) <= max;
const dictionary = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value);

export function validShipping(value: ShippingPolicy) {
  if (
    !dictionary(value) ||
    typeof value.enabled !== "boolean" ||
    !Array.isArray(value.profiles) ||
    !value.profiles.length ||
    value.profiles.length > 100 ||
    !Array.isArray(value.bands) ||
    value.bands.length !== defaultShipping.bands.length ||
    !dictionary(value.products) ||
    !dictionary(value.variants)
  )
    return false;
  if (
    !value.profiles.every(
      (p) =>
        dictionary(p) &&
        typeof p.id === "string" &&
        /^[a-z0-9-]{1,60}$/.test(p.id) &&
        typeof p.name === "string" &&
        p.name.trim().length > 0 &&
        p.name.length <= 100 &&
        (p.dimensions === null
          ? p.grams === null
          : Array.isArray(p.dimensions) &&
            p.dimensions.length === 3 &&
            p.dimensions.every((size) => positiveInteger(size, 1000)) &&
            positiveInteger(p.grams, 20000)) &&
        positiveInteger(p.smallLimit, 20) &&
        typeof p.roomy === "boolean" &&
        typeof p.compressible === "boolean" &&
        typeof p.largeLetter === "boolean",
    )
  )
    return false;
  const ids = new Set(value.profiles.map((p) => p.id));
  return (
    ids.size === value.profiles.length &&
    value.bands.every((band, index) => {
      const standard = defaultShipping.bands[index];
      return (
        dictionary(band) &&
        band.id === standard.id &&
        band.name === standard.name &&
        band.maxGrams === standard.maxGrams &&
        Array.isArray(band.dimensions) &&
        band.dimensions.length === 3 &&
        band.dimensions.every(
          (size, axis) => size === standard.dimensions[axis],
        ) &&
        positiveInteger(band.price, 100000) &&
        positiveInteger(band.packagingGrams, 1000)
      );
    }) &&
    Object.values(value.products).every((id) => ids.has(id)) &&
    Object.values(value.variants).every(
      (assignments) =>
        dictionary(assignments) &&
        Object.values(assignments).every(
          (id) => typeof id === "string" && ids.has(id),
        ),
    )
  );
}
