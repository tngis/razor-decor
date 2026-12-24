"use client";

import { PenLine, Search, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { LiquidMetal } from "@/components/liquid-metal/liquid-metal";
import { cn } from "@/lib/utils";
import { LogoPresetIcon } from "./logo-icons";
import { LOGO_GROUPS, type LogoGroup, searchPresets } from "./logo-presets";

/**
 * Ready-made logo picker: a search box, the category chips, and one row of
 * icons that scrolls sideways. The chips follow the row: the group under the
 * row's left edge is the highlighted one; tapping a chip scrolls the row to
 * that group. Nothing found offers to describe the logo in words instead,
 * carrying the search over.
 */
export function PresetPicker({
  value,
  onChange,
  onAskInWords,
  onSearchFocus,
}: {
  value: string | null;
  onChange: (id: string | null) => void;
  /** Switch to the «Бичгээр» tab with this text. */
  onAskInWords: (text: string) => void;
  onSearchFocus?: (el: HTMLInputElement) => void;
}) {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState<LogoGroup>(LOGO_GROUPS[0]);
  const searchId = useId();
  const row = useRef<HTMLDivElement>(null);
  const chips = useRef<HTMLDivElement>(null);

  const found = searchPresets(query);
  const groups = LOGO_GROUPS.filter((g) => found.some((p) => p.group === g));

  /** The group whose icon sits at the row's left edge. */
  function spy() {
    const el = row.current;
    if (!el) return;
    const edge = el.scrollLeft + 8;
    let current: LogoGroup | null = null;
    for (const item of el.querySelectorAll<HTMLElement>("[data-group]")) {
      if (item.offsetLeft + item.offsetWidth / 2 >= edge) {
        current = item.dataset.group as LogoGroup;
        break;
      }
    }
    // Scrolled to the very end: the last group, even if it is too short to reach the left edge.
    if (el.scrollLeft + el.clientWidth >= el.scrollWidth - 2) {
      const all = el.querySelectorAll<HTMLElement>("[data-group]");
      current = (all[all.length - 1]?.dataset.group as LogoGroup) ?? current;
    }
    if (current) setActive(current);
  }

  function jumpTo(g: LogoGroup) {
    const el = row.current;
    const first = el?.querySelector<HTMLElement>(`[data-group="${g}"]`);
    if (!el || !first) return;
    setActive(g);
    el.scrollTo({ left: first.offsetLeft - 4, behavior: "smooth" });
  }

  // A new search starts the row from its beginning.
  useEffect(() => {
    row.current?.scrollTo({ left: 0 });
    requestAnimationFrame(spy);
  }, [query]);

  // Keep the highlighted chip in view as it changes.
  useEffect(() => {
    const chip = chips.current?.querySelector<HTMLElement>(
      `[data-chip="${active}"]`,
    );
    const bar = chips.current;
    if (!chip || !bar) return;
    const left = chip.offsetLeft;
    if (
      left < bar.scrollLeft ||
      left + chip.offsetWidth > bar.scrollLeft + bar.clientWidth
    ) {
      bar.scrollTo({ left: left - 8, behavior: "smooth" });
    }
  }, [active]);

  return (
    <div className="flex flex-col gap-2.5">
      <div className="relative">
        <label htmlFor={searchId} className="sr-only">
          Лого хайх
        </label>
        <Search
          className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden
        />
        <input
          id={searchId}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={(e) => onSearchFocus?.(e.currentTarget)}
          placeholder="Хайх: машин, зүрх, instagram…"
          autoComplete="off"
          enterKeyHint="search"
          className="h-11 w-full rounded border border-border-strong bg-background pl-9 pr-10 text-base outline-none focus-visible:border-foreground sm:text-sm [&::-webkit-search-cancel-button]:hidden"
        />
        {query ? (
          <button
            type="button"
            onClick={() => setQuery("")}
            aria-label="Хайлт цэвэрлэх"
            className="absolute right-1 top-1/2 flex size-9 -translate-y-1/2 items-center justify-center rounded text-muted-foreground hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        ) : null}
      </div>

      {found.length ? (
        <>
          <div
            ref={chips}
            className="relative -mx-1 flex gap-1.5 overflow-x-auto px-1 [scrollbar-width:none]"
            role="group"
            aria-label="Ангилал"
          >
            {groups.map((g) => (
              <button
                key={g}
                type="button"
                data-chip={g}
                aria-pressed={active === g}
                onClick={() => jumpTo(g)}
                className={cn(
                  "min-h-8 shrink-0 rounded-full px-3 text-[13px] transition-colors",
                  active === g
                    ? "bg-foreground text-background"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {g}
              </button>
            ))}
          </div>

          <div
            ref={row}
            onScroll={spy}
            className="relative -mx-1 -my-0.5 flex snap-x gap-1.5 overflow-x-auto scroll-px-1 px-1 py-1 [scrollbar-width:none]"
            role="radiogroup"
            aria-label="Бэлэн лого"
          >
            {found.map((p, i) => (
              <button
                key={p.id}
                type="button"
                role="radio"
                aria-checked={value === p.id}
                aria-label={p.label}
                title={p.label}
                data-group={p.group}
                // Tapping the chosen one again takes it off.
                onClick={() => onChange(value === p.id ? null : p.id)}
                className={cn(
                  "relative isolate flex size-12 shrink-0 snap-start items-center justify-center rounded-lg border transition-colors",
                  // A little air where one group ends and the next begins.
                  i > 0 && found[i - 1].group !== p.group && "ml-3",
                  value === p.id
                    ? "border-transparent btn-silver"
                    : "border-border-strong hover:bg-muted",
                )}
              >
                {value === p.id ? <LiquidMetal /> : null}
                <LogoPresetIcon id={p.id} className="size-6" />
              </button>
            ))}
          </div>
        </>
      ) : (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
          <p>«{query.trim()}» олдсонгүй.</p>
          <button
            type="button"
            onClick={() => onAskInWords(query.trim())}
            className="inline-flex min-h-9 items-center gap-1.5 rounded border border-border-strong px-3 font-medium hover:bg-muted"
          >
            <PenLine className="size-4" aria-hidden />
            Бичгээр захиалах
          </button>
        </div>
      )}
    </div>
  );
}
