import type { StoreProduct } from "@/data/store";
import type { Attribute, Combination } from "./commerce";

export const oneSize = "One size";
export const colourAttribute = (product: StoreProduct) =>
  product.attributes?.find(
    ({ id, name }) => /^(colou?r)$/i.test(id) || /^(colou?r)$/i.test(name),
  );
export const sizeAttribute = (product: StoreProduct) =>
  product.attributes?.find(
    ({ id, name }) =>
      id.toLowerCase() === "size" || name.toLowerCase() === "size",
  );

export function primaryAttribute(product: StoreProduct) {
  return (
    colourAttribute(product) ??
    product.attributes?.find(
      (attribute) => attribute !== sizeAttribute(product),
    )
  );
}

export function variantGroups(product: StoreProduct) {
  const primary = primaryAttribute(product);
  const variants = product.combinations ?? [];
  return (primary?.values ?? [""]).flatMap((name) => {
    const members = primary
      ? variants.filter((v) => v.values[primary.id] === name)
      : variants;
    if (!members.length) return [];
    return [
      {
        name,
        variants: members,
        photos: [...new Set(members.flatMap((variant) => variant.gallery))],
      },
    ];
  });
}

export function loadProductPhotos(product: StoreProduct): StoreProduct {
  const groups = variantGroups(product);
  const legacy = [...new Set([product.image, ...product.gallery])].filter(
    Boolean,
  );
  const coverGroup =
    groups.find((group) => group.photos.includes(product.image)) ?? groups[0];
  const additions = new Map(
    groups.map((group) => {
      const option = product.options.find(
        (item) =>
          item.name === group.name ||
          group.variants.some((v) => v.optionId === item.id),
      );
      const optionPhotos = option
        ? [option.image, ...(option.gallery ?? [])]
        : [];
      const photos = [
        ...new Set([
          ...optionPhotos.filter(
            (photo) =>
              group.photos.includes(photo) ||
              !groups.some((item) => item.photos.includes(photo)),
          ),
          ...(group === coverGroup
            ? legacy.filter(
                (photo) => !groups.some((item) => item.photos.includes(photo)),
              )
            : []),
        ]),
      ];
      return [group.variants[0].id, photos] as const;
    }),
  );
  return {
    ...product,
    combinations: product.combinations?.map((variant) => ({
      ...variant,
      gallery: [
        ...new Set([...variant.gallery, ...(additions.get(variant.id) ?? [])]),
      ],
    })),
  };
}

export function prepareProduct(
  product: StoreProduct,
): StoreProduct | undefined {
  const groups = variantGroups(product);
  const coverGroup =
    groups.find((group) => group.photos.includes(product.image)) ??
    groups.find((group) => group.photos.length > 0);
  if (!coverGroup) return;
  const image = coverGroup.photos.includes(product.image)
    ? product.image
    : coverGroup.photos[0];
  const gallery = [
    image,
    ...coverGroup.photos.filter((photo) => photo !== image),
  ];
  const usedIds = new Set<string>();
  const options = groups.map((group) => {
    const old = product.options.find(
      (option) =>
        option.name === group.name ||
        group.variants.some((variant) => variant.optionId === option.id),
    );
    const id =
      old && !usedIds.has(old.id)
        ? old.id
        : `${product.slug}-option-${crypto.randomUUID()}`;
    usedIds.add(id);
    const photos = group === coverGroup ? gallery : group.photos;
    return {
      id,
      name: group.name || old?.name || "Default",
      image: photos[0] ?? image,
      gallery: photos.length ? photos : gallery,
      price: product.price,
    };
  });
  const optionByVariant = new Map(
    groups.flatMap((group, index) =>
      group.variants.map((variant) => [variant.id, options[index].id] as const),
    ),
  );
  const combinations = product.combinations?.map((variant) => ({
    ...variant,
    optionId: optionByVariant.get(variant.id),
  }));
  return {
    ...product,
    combinations,
    image,
    gallery,
    options,
    colour: coverGroup.name || options[0].name,
    sizes: sizeAttribute(product)?.values ?? [oneSize],
    salePrice: undefined,
  };
}

function newVariant(values: Combination["values"]): Combination {
  const id = crypto.randomUUID();
  return {
    id,
    values,
    sku: `MD-${id.toUpperCase()}`,
    stock: 0,
    enabled: true,
    gallery: [],
  };
}

export function addColour(product: StoreProduct, name: string): StoreProduct {
  const colour = colourAttribute(product);
  const attributes = product.attributes ?? [];
  const variants = product.combinations ?? [];
  if (!colour) {
    const id = attributes.some((attribute) => attribute.id === "colour")
      ? crypto.randomUUID()
      : "colour";
    return {
      ...product,
      attributes: [{ id, name: "Colour", values: [name] }, ...attributes],
      combinations: variants.map((variant) => ({
        ...variant,
        values: { ...variant.values, [id]: name },
      })),
    };
  }
  const values = Object.fromEntries(
    attributes.map((attribute) => [
      attribute.id,
      attribute.id === colour.id
        ? name
        : attribute === sizeAttribute(product)
          ? oneSize
          : attribute.values[0],
    ]),
  );
  return syncAttributes({
    ...product,
    combinations: [...variants, newVariant(values)],
  });
}

export function addSize(
  product: StoreProduct,
  groupName: string,
  names: string[],
  replaceOneSize: boolean,
): StoreProduct {
  const existingSize = sizeAttribute(product);
  const primary = primaryAttribute(product);
  const attributes = product.attributes ?? [];
  const id = existingSize?.id ?? "size";
  const size: Attribute = existingSize ?? {
    id,
    name: "Size",
    values: [oneSize],
  };
  const variants = (product.combinations ?? []).map((variant) =>
    existingSize
      ? variant
      : {
          ...variant,
          values: { ...variant.values, [id]: oneSize },
        },
  );
  const inGroup = (variant: Combination) =>
    !primary || variant.values[primary.id] === groupName;
  const members = variants.filter(inGroup);
  const keep = (variant: Combination) =>
    !inGroup(variant) ||
    variant.values[id] !== oneSize ||
    !replaceOneSize ||
    members.length > 1 ||
    names.includes(oneSize);
  const template = members[0];
  if (!template) return product;
  const photos =
    variantGroups(product).find((group) => group.name === groupName)?.photos ??
    [];
  const sizes = names.filter(
    (name) =>
      !members.some(
        (variant) => variant.values[id]?.toLowerCase() === name.toLowerCase(),
      ),
  );
  if (!sizes.length) return product;
  return syncAttributes({
    ...product,
    attributes: existingSize ? attributes : [...attributes, size],
    combinations: [
      ...variants.filter(keep),
      ...sizes.map((name) => ({
        ...newVariant({ ...template.values, [id]: name }),
        gallery: photos,
      })),
    ],
  });
}

export function syncAttributes(product: StoreProduct): StoreProduct {
  return {
    ...product,
    attributes: product.attributes?.map((attribute) => ({
      ...attribute,
      values: [
        ...new Set([
          ...attribute.values.filter((value) =>
            product.combinations?.some((v) => v.values[attribute.id] === value),
          ),
          ...(product.combinations ?? []).map(
            (variant) => variant.values[attribute.id],
          ),
        ]),
      ],
    })),
  };
}
