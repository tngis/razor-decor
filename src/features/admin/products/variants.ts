import { slugify, type OPTION_TYPES } from "./schema";

export type EditorOption = {
  name: string;
  type: (typeof OPTION_TYPES)[number];
  helpText: string;
  values: { value: string; swatch: string }[];
};

export type EditorVariant = {
  id?: string;
  /** Empty: made from the product's slug and the options on saving. */
  sku: string;
  options: Record<string, string>;
  price: number;
  compareAtPrice: number | null;
  /** Of a variant that exists: null while its number is left as it is. */
  stock: number | null;
  /** What it was when the new number was typed. A sale since then must not be overwritten. */
  stockFrom?: number;
  imageUrl: string | null;
  isActive: boolean;
};

/** Edited together: a variant names its options by their text. */
export type Catalog = { options: EditorOption[]; variants: EditorVariant[] };

export const NEW_VARIANT: EditorVariant = { sku: "", options: {}, price: 0, compareAtPrice: null, stock: 0, imageUrl: null, isActive: true };

export const comboKey = (o: Record<string, string>) => JSON.stringify(Object.entries(o).sort(([a], [b]) => a.localeCompare(b)));

/** «Хар · Ган · R14», in the order of the options. */
export const comboLabel = (options: EditorOption[], v: EditorVariant) => options.map((o) => v.options[o.name] || "?").join(" · ") || "Үндсэн хувилбар";

/** Every combination of the options' values. */
export function combinations(options: EditorOption[]): Record<string, string>[] {
  return options.reduce<Record<string, string>[]>(
    (all, o) => all.flatMap((combo) => o.values.filter((v) => v.value.trim()).map((v) => ({ ...combo, [o.name]: v.value }))),
    [{}],
  );
}

const at = <T,>(list: T[], i: number, change: (x: T) => T) => list.map((x, j) => (j === i ? change(x) : x));

/** Renames an option, in the variants too. Two of them can be nameless at once: then nobody knows whose the variants are. */
export function renameOption({ options, variants }: Catalog, i: number, name: string): Catalog {
  const old = options[i].name;
  const shared = options.some((o, j) => j !== i && o.name === old);
  return {
    options: at(options, i, (o) => ({ ...o, name })),
    variants: variants.map((v) => {
      if (shared || !(old in v.options)) return v;
      const { [old]: value, ...rest } = v.options;
      return { ...v, options: { ...rest, [name]: value } };
    }),
  };
}

/** The same for one of its values. */
export function renameValue({ options, variants }: Catalog, i: number, j: number, value: string): Catalog {
  const { name, values } = options[i];
  const old = values[j].value;
  const shared = values.some((x, k) => k !== j && x.value === old);
  return {
    options: at(options, i, (o) => ({ ...o, values: at(o.values, j, (x) => ({ ...x, value })) })),
    variants: variants.map((v) => (!shared && v.options[name] === old ? { ...v, options: { ...v.options, [name]: value } } : v)),
  };
}

/** The variants the page was opened with and no longer has. */
export const removedFrom = (opened: EditorVariant[], variants: EditorVariant[]) => opened.filter((o) => !variants.some((v) => v.id === o.id));

/**
 * One variant for each combination: the one there is, the one removed on this
 * page (it may be part of orders and keeps its SKU), or else a new one.
 */
export function fromCombinations({ options, variants }: Catalog, opened: EditorVariant[]) {
  const known = new Map([...removedFrom(opened, variants), ...variants].map((v) => [comboKey(v.options), v]));
  const next = combinations(options).map((c) => known.get(comboKey(c)) ?? { ...NEW_VARIANT, options: c, price: variants[0]?.price ?? 0 });
  return { next, dropped: variants.filter((v) => !next.includes(v)) };
}

export function autoSku(slug: string, options: Record<string, string>) {
  return [slug.slice(0, 24), ...Object.values(options).map(slugify)].filter(Boolean).join("-").toUpperCase().slice(0, 64);
}

/** Gives the variants left without an SKU one of their own, not that of a removed one either. */
export function fillSkus(variants: EditorVariant[], slug: string, opened: EditorVariant[] = []): EditorVariant[] {
  const used = new Set([...variants, ...removedFrom(opened, variants)].map((v) => v.sku.trim().toUpperCase()).filter(Boolean));
  return variants.map((v) => {
    if (v.sku.trim()) return v;
    const base = autoSku(slug, v.options);
    let sku = base;
    for (let n = 2; used.has(sku); n++) sku = `${base.slice(0, 60)}-${n}`;
    used.add(sku);
    return { ...v, sku };
  });
}

/** What keeps a variant from being sold as it stands, and under which of its fields to say so. */
export function variantProblem(v: EditorVariant): { at: "price" | "compareAt"; text: string } | null {
  if (v.isActive && v.price <= 0) return { at: "price", text: "Үнэ оруулна уу, эсвэл «Зарна»-г авна уу." };
  if (v.compareAtPrice !== null && v.compareAtPrice <= v.price) return { at: "compareAt", text: "Одоогийн үнээс их байна." };
  return null;
}
