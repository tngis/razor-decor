"use client";

import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { available, stockState, type RowVariant, type StockState } from "./stock";

export type VariantFilterValue = {
  /** Option name → chosen value; a missing key means «Бүгд». */
  options: Record<string, string>;
  stock: StockState | "all";
  q: string;
};

export const EMPTY_FILTER: VariantFilterValue = { options: {}, stock: "all", q: "" };

/** Search box only when chips alone would leave a long list. */
const SEARCH_FROM = 8;

export function filterVariants(variants: RowVariant[], f: VariantFilterValue): RowVariant[] {
  const needle = f.q.trim().toLowerCase();
  return variants.filter(
    (v) =>
      Object.entries(f.options).every(([name, value]) => v.options[name] === value) &&
      (f.stock === "all" || stockState(available(v)) === f.stock) &&
      (!needle || v.sku.toLowerCase().includes(needle) || v.label.toLowerCase().includes(needle)),
  );
}

export function isFiltered(f: VariantFilterValue) {
  return Object.keys(f.options).length > 0 || f.stock !== "all" || f.q.trim() !== "";
}

const STOCK_CHIPS: { key: VariantFilterValue["stock"]; label: string }[] = [
  { key: "all", label: "Бүгд" },
  { key: "out", label: "Дууссан" },
  { key: "low", label: "Дуусч буй" },
  { key: "ok", label: "Хангалттай" },
];

/**
 * Narrows a product's variants by option value («Өнгө: Хар»), stock state and,
 * for long lists, SKU text. One row of chips per option that actually varies.
 */
export function VariantFilter({
  variants,
  optionNames,
  value,
  onChange,
  showStock = true,
}: {
  variants: RowVariant[];
  optionNames: string[];
  value: VariantFilterValue;
  onChange: (next: VariantFilterValue) => void;
  showStock?: boolean;
}) {
  // Values in first-seen order, so chips follow the variant list.
  const groups = optionNames
    .map((name) => ({
      name,
      values: [...new Set(variants.map((v) => v.options[name]).filter((x): x is string => Boolean(x)))],
    }))
    .filter((g) => g.values.length > 1);

  const stockCounts = Object.fromEntries(
    STOCK_CHIPS.map((c) => [
      c.key,
      c.key === "all" ? variants.length : variants.filter((v) => stockState(available(v)) === c.key).length,
    ]),
  );

  return (
    <div className="flex flex-col gap-3">
      {variants.length >= SEARCH_FROM ? (
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            value={value.q}
            onChange={(e) => onChange({ ...value, q: e.target.value })}
            placeholder="SKU, variant-аар хайх"
            aria-label="Variant хайх"
            className="h-10 pl-9 text-sm"
          />
        </div>
      ) : null}

      {groups.map((g) => (
        <ChipRow
          key={g.name}
          label={g.name}
          chips={[{ key: "", label: "Бүгд" }, ...g.values.map((v) => ({ key: v, label: v }))]}
          selected={value.options[g.name] ?? ""}
          onSelect={(key) => {
            const options = { ...value.options };
            if (key) options[g.name] = key;
            else delete options[g.name];
            onChange({ ...value, options });
          }}
        />
      ))}

      {showStock ? (
        <ChipRow
          label="Үлдэгдэл"
          chips={STOCK_CHIPS.filter((c) => c.key === "all" || stockCounts[c.key] > 0).map((c) => ({
            key: c.key,
            label: c.label,
            count: stockCounts[c.key],
          }))}
          selected={value.stock}
          onSelect={(key) => onChange({ ...value, stock: key as VariantFilterValue["stock"] })}
        />
      ) : null}
    </div>
  );
}

function ChipRow({
  label,
  chips,
  selected,
  onSelect,
}: {
  label: string;
  chips: { key: string; label: string; count?: number }[];
  selected: string;
  onSelect: (key: string) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap items-center gap-1.5">
      <span className="mr-1 text-[11px] font-semibold uppercase tracking-[0.15em] text-muted-foreground">{label}</span>
      {chips.map((c) => {
        const on = c.key === selected;
        return (
          <button
            key={c.key || "all"}
            type="button"
            aria-pressed={on}
            onClick={() => onSelect(c.key)}
            className={cn(
              "min-h-8 rounded-full border px-3 text-xs font-medium transition-colors",
              on ? "border-foreground bg-foreground text-background" : "border-border-strong hover:bg-muted",
            )}
          >
            {c.label}
            {c.count != null ? <span className="ml-1 opacity-60">{c.count}</span> : null}
          </button>
        );
      })}
    </div>
  );
}
