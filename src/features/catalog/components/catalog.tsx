"use client";

import { ArrowUpDown, ChevronDown } from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";
import { LiquidMetal } from "@/components/liquid-metal/liquid-metal";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/misc";
import { cn } from "@/lib/utils";
import type { Product } from "@/types/domain";
import { applyCatalogView, parseCatalogView, SORT_LABELS } from "../filter";
import { PRODUCT_GRID } from "./product-grid-class";

export type CatalogItem = Pick<Product, "id" | "category" | "createdAt" | "minPrice" | "soldCount"> & {
  /** Rendered on the server. */
  card: React.ReactNode;
};

/**
 * All products, with the category tags above them (they scroll sideways on a
 * phone) and the sort menu at the right edge.
 *
 * Every product is already on the page, so choosing happens here, at once,
 * with no request. The choice is kept in the URL through the History API,
 * which Next feeds back into useSearchParams: links, reload and Back work.
 */
export function Catalog({ title, categories, items }: { title: string; categories: { slug: string; name: string }[]; items: CatalogItem[] }) {
  const pathname = usePathname();
  const params = useSearchParams();
  const view = parseCatalogView(Object.fromEntries(params));
  // An unknown category in the address shows everything.
  const category = categories.find((c) => c.slug === view.category);
  const results = applyCatalogView(items, { ...view, category: category?.slug });

  /** The address with one value changed; null is the default, left out of the URL. */
  const hrefWith = (key: "sort" | "category", value: string | null) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    const qs = next.toString();
    return qs ? `${pathname}?${qs}` : pathname;
  };
  // replace, not push: otherwise Back walks through every tag tapped.
  const go = (href: string) => window.history.replaceState(null, "", href);

  // Arriving with a tag chosen that sits past the edge of the row.
  const row = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = row.current;
    const tag = el?.querySelector<HTMLElement>('[aria-current="true"]');
    if (!el || !tag) return;
    const past = tag.getBoundingClientRect().right - el.getBoundingClientRect().right;
    if (past > 0) el.scrollLeft += past + 16;
  }, []);

  return (
    <>
      <h1 className="text-[34px] font-bold leading-tight md:text-[44px]">{category?.name ?? title}</h1>
      <div className="flex items-start gap-2 sm:gap-4">
        {/* The space above and below is for the metal's edge, which swells past the chosen tag. */}
        <nav ref={row} aria-label="Ангилал" className="-my-1 -ml-4 flex min-w-0 flex-1 gap-2 overflow-x-auto py-1 pl-4 [scrollbar-width:none] sm:ml-0 sm:flex-wrap sm:pl-0">
          {[{ slug: null, name: "Бүгд" }, ...categories].map((c) => {
            const on = c.slug === (category?.slug ?? null);
            const href = hrefWith("category", c.slug);
            return (
              <Link
                key={c.slug ?? "all"}
                href={href}
                prefetch={false}
                aria-current={on ? "true" : undefined}
                onClick={(e) => {
                  // Opening in a new tab stays the browser's business.
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                  e.preventDefault();
                  go(href);
                }}
                className={cn(
                  "relative isolate flex h-11 shrink-0 items-center whitespace-nowrap rounded border px-4 text-sm font-medium transition-colors",
                  on ? "border-transparent btn-silver" : "border-border-strong hover:border-foreground",
                )}
              >
                {on ? <LiquidMetal /> : null}
                {c.name}
              </Link>
            );
          })}
        </nav>
        {/* On a phone an icon; the select lies under it, so the phone's own picker opens. */}
        <label className="relative shrink-0">
          <select
            value={view.sort}
            onChange={(e) => go(hrefWith("sort", e.target.value === "new" ? null : e.target.value))}
            aria-label="Эрэмбэлэх"
            className="h-11 cursor-pointer appearance-none rounded border border-border-strong bg-background pl-4 pr-10 text-sm font-medium transition-colors hover:border-foreground max-sm:w-11 max-sm:px-0 max-sm:text-transparent"
          >
            {Object.entries(SORT_LABELS).map(([k, v]) => (
              <option key={k} value={k} className="text-foreground">
                {v}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 size-4 -translate-y-1/2 max-sm:hidden" aria-hidden />
          <ArrowUpDown className="pointer-events-none absolute left-1/2 top-1/2 size-5 -translate-1/2 sm:hidden" aria-hidden />
          {/* The icon cannot say which order is on, only that it is not the usual one. */}
          {view.sort !== "new" ? <span className="pointer-events-none absolute -right-1 -top-1 size-2.5 rounded-full bg-foreground ring-2 ring-background sm:hidden" aria-hidden /> : null}
        </label>
      </div>
      {results.length ? (
        <div className={PRODUCT_GRID}>
          {results.map((p) => (
            <div key={p.id}>{p.card}</div>
          ))}
        </div>
      ) : (
        <EmptyState
          title="Бараа алга"
          description="Энэ ангилалд одоогоор бараа байхгүй байна."
          action={
            <Button variant="outline" onClick={() => go(hrefWith("category", null))}>
              Бүх бүтээгдэхүүн үзэх
            </Button>
          }
        />
      )}
    </>
  );
}
