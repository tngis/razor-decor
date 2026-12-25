"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

/**
 * A row of links that scrolls sideways when it does not fit (a phone) and
 * brings the chosen one into view: hidden, it says nothing about what the page
 * shows.
 */
export function ScrollRow({ label, className, children }: { label: string; className?: string; children: React.ReactNode }) {
  const row = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = row.current;
    const chosen = el?.querySelector<HTMLElement>("[aria-current]");
    if (!el || !chosen) return;
    const { left, width } = chosen.getBoundingClientRect();
    const box = el.getBoundingClientRect();
    if (left < box.left || left + width > box.right) el.scrollLeft += left + width / 2 - (box.left + box.width / 2);
  }, [children]);
  return (
    <nav ref={row} aria-label={label} className={cn("no-scrollbar relative overflow-x-auto", className)}>
      {children}
    </nav>
  );
}

/** A rounded track of `segment` chips: the main split of a list. */
export function FilterSegment({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <ScrollRow label={label} className="-mx-3 px-3 md:-mx-4 md:px-4">
      <div className="inline-flex w-max items-center gap-0.5 rounded-full bg-secondary p-1">{children}</div>
    </ScrollRow>
  );
}
