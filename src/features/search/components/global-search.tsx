"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Command } from "cmdk";
import { BookOpen, LayoutGrid, Package, Search, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { Dialog as D } from "radix-ui";
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { formatMNT } from "@/lib/format";
import { isSearchable, MAX_SEARCH_LENGTH, MIN_SEARCH_LENGTH } from "@/lib/search";
import { cn } from "@/lib/utils";
import { EMPTY_SEARCH, SEARCH_KIND_LABEL, SEARCH_KINDS, type SearchHit, type SearchKind, type SearchResponse } from "../types";

/**
 * Site-wide type-ahead search, ported from Vonscent. A bar in the header from
 * `md`, an icon on phones; both open the same palette, as does ⌘K / Ctrl+K.
 * Render ONE per page: each instance registers the shortcut.
 *
 * Matching happens on the server (/api/search); cmdk only supplies listbox
 * semantics and ↑/↓/Enter, Radix Dialog the focus trap and dismissal.
 */

const PLACEHOLDER = "Бүтээгдэхүүн хайх";
const DEBOUNCE_MS = 250;
/** The header bar is narrower than a readable result row. */
const PANEL_MIN_WIDTH = 440;

const KIND_ICON: Record<SearchKind, React.ComponentType<{ className?: string }>> = {
  product: Package,
  category: LayoutGrid,
  post: BookOpen,
};

const noopSubscribe = () => () => {};
const shortcutLabel = () => (/Mac|iPhone|iPad/.test(navigator.platform) ? "⌘K" : "Ctrl+K");

async function fetchSearch(q: string, signal: AbortSignal): Promise<SearchResponse> {
  const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`, { signal });
  if (!res.ok) throw new Error(`search ${res.status}`);
  return res.json();
}

function hitMeta(hit: SearchHit): string | null {
  if (hit.soldOut) return "Дууссан";
  if (hit.price != null) return `${formatMNT(hit.price)}${hit.priceFrom ? "-с" : ""}`;
  return hit.itemCount ? `${hit.itemCount} бараа` : null;
}

function HitRow({ hit, onSelect }: { hit: SearchHit; onSelect: () => void }) {
  const Icon = KIND_ICON[hit.kind];
  const meta = hitMeta(hit);
  return (
    <Command.Item
      value={`${hit.kind}-${hit.id}`}
      onSelect={onSelect}
      className="flex cursor-pointer items-center gap-3 px-4 py-2.5 data-[selected=true]:bg-muted"
    >
      <span className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded bg-muted text-muted-foreground">
        {hit.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={hit.imageUrl} alt="" className="size-full bg-photo object-cover" />
        ) : (
          <Icon className="size-5" />
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">{hit.title}</span>
        {hit.subtitle ? <span className="block truncate text-xs text-muted-foreground">{hit.subtitle}</span> : null}
      </span>
      {meta ? <span className="shrink-0 text-sm text-muted-foreground">{meta}</span> : null}
    </Command.Item>
  );
}

export function GlobalSearch() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");
  const [term, setTerm] = useState("");
  const barRef = useRef<HTMLButtonElement>(null);
  // From `md` the panel opens exactly over the bar, as if the bar itself woke up.
  const [anchor, setAnchor] = useState<{ top: number; left: number; width: number } | null>(null);
  const shortcut = useSyncExternalStore(noopSubscribe, shortcutLabel, () => "⌘K");

  const typed = value.trim();
  const ready = isSearchable(typed);

  useEffect(() => {
    const t = setTimeout(() => setTerm(typed), DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [typed]);

  const query = useQuery({
    queryKey: ["search", term],
    queryFn: ({ signal }) => fetchSearch(term, signal),
    enabled: open && isSearchable(term),
    placeholderData: keepPreviousData,
    retry: 1,
  });
  // Rows still belong to an earlier word until the debounce and the request settle.
  const pending = ready && (typed !== term || query.isFetching);
  const data = (ready && !query.isError && query.data) || EMPTY_SEARCH;
  const count = SEARCH_KINDS.reduce((n, k) => n + data.results[k].length, 0);

  function onOpenChange(next: boolean) {
    setOpen(next);
    if (!next) {
      setValue("");
      setTerm("");
    }
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // `key` is missing on the keydown Chrome fires when autofill is picked;
      // `code` keeps the shortcut working on a Cyrillic keyboard layout.
      if ((e.key?.toLowerCase() === "k" || e.code === "KeyK") && (e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey) {
        e.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    const measure = () => {
      const r = barRef.current?.getBoundingClientRect();
      // No bar on phones; and the header may be scrolled away (top < 0).
      if (!r || !r.width || r.top < 0) return setAnchor(null);
      const width = Math.max(r.width, PANEL_MIN_WIDTH);
      setAnchor({ top: r.top, left: Math.max(16, r.right - width), width });
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [open]);

  function goTo(path: string) {
    onOpenChange(false);
    router.push(path);
  }
  const goToAll = () => goTo(`/search?q=${encodeURIComponent(typed)}`);

  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Trigger
        ref={barRef}
        aria-label={PLACEHOLDER}
        className="hidden h-11 w-full min-w-0 items-center gap-2.5 rounded bg-muted px-3.5 text-left text-sm text-muted-foreground transition-colors hover:bg-border md:flex"
      >
        <Search className="size-[18px] shrink-0" aria-hidden />
        <span className="min-w-0 flex-1 truncate">{PLACEHOLDER}</span>
        <kbd aria-hidden className="hidden rounded bg-background px-1.5 py-0.5 font-sans text-[11px] lg:inline">
          {shortcut}
        </kbd>
      </D.Trigger>
      <D.Trigger aria-label="Хайх" className="flex size-11 items-center justify-center rounded hover:bg-muted md:hidden">
        <Search className="size-[22px]" strokeWidth={1.8} />
      </D.Trigger>

      <D.Portal>
        <D.Overlay className="fixed inset-0 z-50 animate-fade-in bg-black/40 backdrop-blur-sm" />
        <D.Content
          aria-describedby={undefined}
          style={anchor ? { ...anchor, translate: "none" } : undefined}
          className={cn(
            "fixed left-1/2 top-3 z-50 w-[calc(100%-1.5rem)] -translate-x-1/2 overflow-hidden rounded bg-background shadow-2xl ring-1 ring-border md:top-[12vh]",
            anchor ? "animate-search-open" : "max-w-xl animate-fade-in",
          )}
        >
          <D.Title className="sr-only">Хайлт</D.Title>
          <Command shouldFilter={false} label="Хайлт">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Command.Input
                autoFocus
                value={value}
                onValueChange={setValue}
                maxLength={MAX_SEARCH_LENGTH}
                enterKeyHint="search"
                placeholder={PLACEHOLDER}
                onKeyDown={(e) => {
                  // Enter opens the highlighted row, unless the rows are stale or absent.
                  if (e.key === "Enter" && !e.nativeEvent.isComposing && ready && (pending || count === 0)) {
                    e.preventDefault();
                    goToAll();
                  }
                }}
                className="h-12 w-full bg-transparent pl-[42px] pr-12 text-base outline-none placeholder:text-muted-foreground md:h-11 md:text-sm"
              />
              <D.Close
                aria-label="Хаах"
                className="absolute right-0 top-1/2 flex size-11 -translate-y-1/2 items-center justify-center text-muted-foreground hover:text-foreground"
              >
                <X className="size-5" />
              </D.Close>
            </div>

            <div
              className={cn(
                "grid transition-[grid-template-rows] duration-200 ease-out",
                typed ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
              )}
            >
              <div className="min-h-0 overflow-hidden">
                {typed && !ready ? (
                  <p className="border-t px-4 py-6 text-center text-sm text-muted-foreground">
                    Хайлт {MIN_SEARCH_LENGTH} тэмдэгтээс эхэлнэ
                  </p>
                ) : null}

                {ready ? (
                  <Command.List
                    aria-busy={pending}
                    className="max-h-[45svh] overflow-y-auto overscroll-contain border-t md:max-h-[60vh]"
                  >
                    <Command.Empty className="px-4 py-6 text-center text-sm text-muted-foreground">
                      {pending ? (
                        "Хайж байна…"
                      ) : query.isError ? (
                        "Хайлт түр ажиллахгүй байна. Дахин оролдоно уу."
                      ) : (
                        <>
                          «{typed}» гэсэн илэрц олдсонгүй. Өөр үгээр хайж үзээрэй.
                          <button
                            type="button"
                            onClick={() => goTo("/custom-order")}
                            className="mx-auto mt-2 block min-h-11 font-medium text-foreground underline underline-offset-4"
                          >
                            Захиалгаар хийлгэх үү?
                          </button>
                        </>
                      )}
                    </Command.Empty>

                    {data.approximate && data.results.product.length ? (
                      <p className="px-4 pt-3 text-sm text-muted-foreground">Яг таарсан бараа алга. Ойролцоо илэрц:</p>
                    ) : null}

                    {SEARCH_KINDS.map((kind) =>
                      data.results[kind].length ? (
                        <Command.Group
                          key={kind}
                          heading={SEARCH_KIND_LABEL[kind]}
                          className="pb-1 **:[[cmdk-group-heading]]:px-4 **:[[cmdk-group-heading]]:pb-1 **:[[cmdk-group-heading]]:pt-3 **:[[cmdk-group-heading]]:text-xs **:[[cmdk-group-heading]]:font-semibold **:[[cmdk-group-heading]]:text-muted-foreground"
                        >
                          {data.results[kind].map((hit) => (
                            <HitRow key={hit.id} hit={hit} onSelect={() => goTo(hit.href)} />
                          ))}
                        </Command.Group>
                      ) : null,
                    )}

                    {data.productTotal > 0 ? (
                      <Command.Item
                        value="show-all"
                        onSelect={goToAll}
                        className="flex min-h-12 cursor-pointer items-center justify-center border-t px-4 text-sm font-medium data-[selected=true]:bg-muted"
                      >
                        Бүх илэрцийг харах ({data.productTotal}) →
                      </Command.Item>
                    ) : null}
                  </Command.List>
                ) : null}
              </div>
            </div>
          </Command>
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}
