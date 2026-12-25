/** Shared by the product list (server) and its row dialogs (client). */

/** Боломжит үлдэгдэл үүнээс бага буюу тэнцүү бол «Дуусч буй». */
export const LOW_STOCK_THRESHOLD = 3;

export type StockState = "out" | "low" | "ok";

export function stockState(available: number): StockState {
  if (available <= 0) return "out";
  if (available <= LOW_STOCK_THRESHOLD) return "low";
  return "ok";
}

export const STOCK_TONE = { out: "danger", low: "warning", ok: "success" } as const;
export const STOCK_LABEL = { out: "Дууссан", low: "Дуусч буй", ok: "Хангалттай" } as const;

export type RowVariant = {
  id: string;
  sku: string;
  /** "Хар · Ган · R15" */
  label: string;
  options: Record<string, string>;
  price: number;
  compareAtPrice: number | null;
  stock: number;
  reserved: number;
  isActive: boolean;
};

export type RowProduct = {
  id: string;
  name: string;
  slug: string;
  isActive: boolean;
  isFeatured: boolean;
  /** Option names in the product's order («Өнгө», «Хэмжээ»). */
  optionNames: string[];
  variants: RowVariant[];
};

export const available = (v: Pick<RowVariant, "stock" | "reserved">) => v.stock - v.reserved;

/** A product is as scarce as the scarcest variant it sells: that is the one a customer finds missing. */
export function productStock(selling: Pick<RowVariant, "stock" | "reserved">[]): StockState {
  const states = selling.map((v) => stockState(available(v)));
  return states.includes("out") ? "out" : states.includes("low") ? "low" : "ok";
}
