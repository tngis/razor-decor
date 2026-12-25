"use client";

import { ArrowUpDown, Boxes, Shapes, Star } from "lucide-react";
import { IconFilter, iconFilterClass, useUrlFilter } from "@/features/admin/ui/icon-filter";
import { SearchField } from "@/features/admin/ui/search-field";
import { cn } from "@/lib/utils";
import { LOW_STOCK_THRESHOLD, STOCK_LABEL } from "./stock";

const STATUS = [
  { value: "", label: "Бүгд" },
  { value: "active", label: "Идэвхтэй" },
  { value: "hidden", label: "Нуусан" },
];

const STOCK = [
  { value: "", label: "Бүх үлдэгдэл" },
  { value: "ok", label: STOCK_LABEL.ok },
  { value: "low", label: `${STOCK_LABEL.low} (≤${LOW_STOCK_THRESHOLD})` },
  { value: "out", label: STOCK_LABEL.out },
  { value: "scarce", label: "Нөхөх хэрэгтэй" },
];

const SORT = [
  { value: "", label: "Шинэ нь эхэнд" },
  { value: "name", label: "Нэрээр" },
  { value: "price", label: "Үнэ өсөхөөр" },
  { value: "price-desc", label: "Үнэ буурахаар" },
  { value: "stock", label: "Үлдэгдэл багаас" },
  { value: "sold-desc", label: "Их зарагдсанаас" },
];

/** Every filter of the product list on one line: the lesser ones are icons with a menu, filled while in use. */
export function ProductsToolbar({ categories }: { categories: { id: string; name: string }[] }) {
  const { params, set, pending } = useUrlFilter();
  const status = params.get("status") ?? "";
  const featured = params.get("featured") === "1";
  const value = (key: string) => params.get(key) ?? "";
  return (
    <div aria-busy={pending} className={cn("space-y-2 transition-opacity md:flex md:flex-wrap md:items-center md:gap-x-3 md:gap-y-2 md:space-y-0", pending && "opacity-60")}>
      <div className="flex flex-wrap items-center gap-2">
        <IconFilter
          icon={<Shapes aria-hidden />}
          label="Ангилал"
          value={value("category")}
          onSelect={(category) => set({ category })}
          options={[{ value: "", label: "Бүх ангилал" }, ...categories.map((c) => ({ value: c.id, label: c.name })), { value: "none", label: "Ангилалгүй" }]}
        />
        <IconFilter icon={<Boxes aria-hidden />} label="Үлдэгдэл" value={value("stock")} onSelect={(stock) => set({ stock })} options={STOCK} />
        <IconFilter icon={<ArrowUpDown aria-hidden />} label="Эрэмбэ" value={value("sort")} onSelect={(sort) => set({ sort })} options={SORT} />
        <button
          type="button"
          aria-pressed={featured}
          aria-label="Зөвхөн онцлох бараа"
          title="Зөвхөн онцлох бараа"
          onClick={() => set({ featured: featured ? "" : "1" })}
          className={iconFilterClass(featured)}
        >
          <Star className={cn(featured && "fill-current")} aria-hidden />
        </button>
        <SearchField label="Барааг нэрээр хайх" placeholder="Нэрээр хайх…" className="min-w-0 max-sm:basis-full sm:w-auto sm:flex-1 md:w-60 md:flex-none" />
      </div>
      <div role="group" aria-label="Төлвөөр шүүх" className="grid grid-cols-3 gap-1.5 md:flex">
        {STATUS.map((s) => (
          <button
            key={s.value}
            type="button"
            aria-pressed={status === s.value}
            onClick={() => set({ status: s.value })}
            className={cn(
              "min-h-11 rounded-md px-2 text-xs font-medium transition-colors md:min-h-10 md:px-3.5",
              status === s.value ? "bg-cta text-cta-foreground" : "bg-secondary text-muted-foreground hover:text-foreground",
            )}
          >
            {s.label}
          </button>
        ))}
      </div>
    </div>
  );
}
