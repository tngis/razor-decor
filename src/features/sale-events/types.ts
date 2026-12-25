import type { ProductVariant } from "@/types/domain";

/**
 * Live sale for one variant, as returned by SQL `variant_sale_prices()`.
 * The SQL function is the single source of the pricing rule; create_order()
 * charges with the same function, so nothing here recomputes a price.
 */
export type VariantSale = {
  salePrice: number;
  eventId: string;
  eventName: string;
  endsAt: string;
};

/** A catalog variant that may carry live sale info (attached in catalog queries). */
export type SaleAwareVariant = ProductVariant & { sale?: VariantSale | null };
type Priced = Pick<SaleAwareVariant, "price" | "sale">;

export function variantSale(v: Priced | undefined | null): VariantSale | null {
  return v?.sale ?? null;
}

/** Price the customer pays right now (display; the server recomputes at checkout). */
export function effectivePrice(v: Priced): number {
  return variantSale(v)?.salePrice ?? v.price;
}

/** Display-only: "−N%" badge value, rounded down so it never overstates. */
export function discountPercent(price: number, salePrice: number): number {
  if (price <= 0 || salePrice >= price) return 0;
  // Multiplied first: 0.29 * 100 is 28.999… and would show 28%.
  return Math.floor(((price - salePrice) * 100) / price);
}

export type ProductSaleSummary = {
  /** lowest price payable among variants */
  minPrice: number;
  /** lowest base price among variants */
  minBasePrice: number;
  hasRange: boolean;
  /** best discount among variants on sale */
  maxPercent: number;
  /** earliest end among the variants' live sales */
  endsAt: string;
  eventName: string;
};

/** Summary of a product's live sale, or null if no variant is on sale. */
export function productSale(product: { variants: readonly Priced[] }): ProductSaleSummary | null {
  const onSale = product.variants.filter((v) => variantSale(v));
  if (!onSale.length) return null;
  const pays = product.variants.map(effectivePrice);
  let maxPercent = 0;
  let endsAt = "";
  let eventName = "";
  for (const v of onSale) {
    const s = variantSale(v)!;
    maxPercent = Math.max(maxPercent, discountPercent(v.price, s.salePrice));
    if (!endsAt || Date.parse(s.endsAt) < Date.parse(endsAt)) {
      endsAt = s.endsAt;
      eventName = s.eventName;
    }
  }
  return {
    minPrice: Math.min(...pays),
    minBasePrice: Math.min(...product.variants.map((v) => v.price)),
    hasRange: new Set(pays).size > 1,
    maxPercent,
    endsAt,
    eventName,
  };
}
