import type { Product, ProductVariant } from "@/types/domain";

export type Selection = Record<string, string | undefined>;

/** The variant matching every selected option, if the selection is complete. */
export function findVariant(product: Pick<Product, "options" | "variants">, selection: Selection) {
  if (product.options.some((o) => !selection[o.name])) return undefined;
  return product.variants.find((v) => product.options.every((o) => v.options[o.name] === selection[o.name]));
}

/**
 * Whether picking `value` for `optionName` (keeping the other current picks)
 * can still lead to an in-stock variant. Used to grey out sold-out choices.
 */
export function isValueAvailable(
  product: Pick<Product, "options" | "variants">,
  selection: Selection,
  optionName: string,
  value: string,
) {
  return product.variants.some(
    (v) =>
      v.available > 0 &&
      v.options[optionName] === value &&
      product.options.every(
        (o) => o.name === optionName || !selection[o.name] || v.options[o.name] === selection[o.name],
      ),
  );
}

/** Lowest/highest price among variants compatible with the partial selection. */
export function priceRange(variants: ProductVariant[], selection: Selection) {
  const compatible = variants.filter((v) =>
    Object.entries(selection).every(([k, val]) => !val || v.options[k] === val),
  );
  const prices = (compatible.length ? compatible : variants).map((v) => v.price);
  return { min: Math.min(...prices), max: Math.max(...prices) };
}

/** Options that still need a choice, in display order. */
export function missingOptions(product: Pick<Product, "options">, selection: Selection) {
  return product.options.filter((o) => !selection[o.name]).map((o) => o.name);
}

/** Pre-select options that have only one value. */
export function initialSelection(product: Pick<Product, "options">): Selection {
  return Object.fromEntries(
    product.options.filter((o) => o.values.length === 1).map((o) => [o.name, o.values[0].value]),
  );
}

export function variantLabel(variant: Pick<ProductVariant, "options">) {
  return Object.values(variant.options).join(" · ");
}
