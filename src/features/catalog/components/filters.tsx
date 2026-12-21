"use client";

import { SlidersHorizontal } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

export type Facets = {
  color: { value: string; swatch: string | null }[];
  material: string[];
  size: string[];
};

const SORT_LABELS = {
  new: "Шинэ нь эхэндээ",
  popular: "Их зарагдсан",
  price_asc: "Үнэ: багаас их",
  price_desc: "Үнэ: ихээс бага",
} as const;

function useParamUpdater() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, start] = useTransition();
  const update = (mutate: (p: URLSearchParams) => void) => {
    const next = new URLSearchParams(params.toString());
    mutate(next);
    start(() => router.replace(`${pathname}?${next.toString()}`, { scroll: false }));
  };
  return { params, update, pending };
}

export function SortSelect() {
  const { params, update } = useParamUpdater();
  return (
    <label className="flex min-w-0 items-center gap-2 text-sm">
      <span className="hidden text-muted-foreground sm:inline">Эрэмбэлэх</span>
      <select
        value={params.get("sort") ?? "new"}
        onChange={(e) => update((p) => p.set("sort", e.target.value))}
        className="h-11 w-full min-w-0 rounded border border-border-strong bg-background px-3 text-sm sm:w-auto"
        aria-label="Эрэмбэлэх"
      >
        {Object.entries(SORT_LABELS).map(([k, v]) => (
          <option key={k} value={k}>
            {v}
          </option>
        ))}
      </select>
    </label>
  );
}

function FilterGroups({ facets }: { facets: Facets }) {
  const { params, update } = useParamUpdater();
  const selected = (key: string) => (params.get(key) ?? "").split(",").filter(Boolean);
  const toggle = (key: string, value: string) =>
    update((p) => {
      const cur = new Set(selected(key));
      if (cur.has(value)) cur.delete(value);
      else cur.add(value);
      if (cur.size) p.set(key, [...cur].join(","));
      else p.delete(key);
    });

  const pill = (on: boolean) =>
    cn(
      "min-h-11 rounded border px-3.5 text-sm font-medium transition-colors",
      on ? "border-foreground bg-foreground text-background" : "border-border-strong hover:border-foreground",
    );

  return (
    <div className="flex flex-col gap-7">
      {facets.color.length ? (
        <fieldset className="flex flex-col gap-3">
          <legend className="mb-3 text-sm font-semibold">Өнгө</legend>
          <div className="flex flex-wrap gap-2">
            {facets.color.map((c) => {
              const on = selected("color").includes(c.value);
              return (
                <button key={c.value} type="button" aria-pressed={on} onClick={() => toggle("color", c.value)} className={cn(pill(on), "flex items-center gap-2")}>
                  <span className="size-4 rounded-full border border-border-strong" style={{ background: c.swatch ?? undefined }} aria-hidden />
                  {c.value}
                </button>
              );
            })}
          </div>
        </fieldset>
      ) : null}
      {(
        [
          ["material", "Материал", facets.material],
          ["size", "Хэмжээ", facets.size],
        ] as const
      ).map(([key, label, values]) =>
        values.length ? (
          <fieldset key={key} className="flex flex-col">
            <legend className="mb-3 text-sm font-semibold">{label}</legend>
            <div className="flex flex-wrap gap-2">
              {values.map((v) => {
                const on = selected(key).includes(v);
                return (
                  <button key={v} type="button" aria-pressed={on} onClick={() => toggle(key, v)} className={pill(on)}>
                    {v}
                  </button>
                );
              })}
            </div>
          </fieldset>
        ) : null,
      )}
      <fieldset className="flex flex-col">
        <legend className="mb-3 text-sm font-semibold">Үнэ (₮)</legend>
        <form
          className="flex items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            update((p) => {
              for (const k of ["min", "max"]) {
                const v = String(fd.get(k) ?? "").replace(/\D/g, "");
                if (v) p.set(k, v);
                else p.delete(k);
              }
            });
          }}
        >
          <input name="min" inputMode="numeric" defaultValue={params.get("min") ?? ""} placeholder="Доод" aria-label="Доод үнэ" className="h-11 w-full min-w-0 rounded border border-border-strong bg-background px-3 text-sm" />
          <span aria-hidden>–</span>
          <input name="max" inputMode="numeric" defaultValue={params.get("max") ?? ""} placeholder="Дээд" aria-label="Дээд үнэ" className="h-11 w-full min-w-0 rounded border border-border-strong bg-background px-3 text-sm" />
          <Button type="submit" variant="outline" size="sm" className="h-11">
            OK
          </Button>
        </form>
      </fieldset>
      <Button
        type="button"
        variant="link"
        className="self-start text-sm"
        onClick={() => update((p) => ["color", "material", "size", "min", "max"].forEach((k) => p.delete(k)))}
      >
        Шүүлтүүр цэвэрлэх
      </Button>
    </div>
  );
}

export function FilterSidebar({ facets }: { facets: Facets }) {
  return (
    <aside className="hidden w-60 shrink-0 lg:block" aria-label="Шүүлтүүр">
      <FilterGroups facets={facets} />
    </aside>
  );
}

export function FilterSheet({ facets, count }: { facets: Facets; count: number }) {
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="outline" className="w-full sm:w-auto lg:hidden">
          <SlidersHorizontal /> Шүүлтүүр
        </Button>
      </SheetTrigger>
      <SheetContent side="bottom" title="Шүүлтүүр">
        <div className="p-5 pb-8">
          <FilterGroups facets={facets} />
          <p className="mt-6 text-sm text-muted-foreground">{count} бүтээгдэхүүн</p>
        </div>
      </SheetContent>
    </Sheet>
  );
}
