import Link from "next/link";
import { cn } from "@/lib/utils";
import { ScrollRow } from "./filter-segment";

/** A page's parts as tabs of equal width across it. Links, so each part has its own address. */
export function SegmentedNav({ label, tabs }: { label: string; tabs: { href: string; label: string; active: boolean; count?: number }[] }) {
  return (
    <ScrollRow label={label} className="rounded-xl bg-secondary p-1">
      <div className="flex min-w-max gap-1 text-sm">
        {tabs.map((t) => (
          <Link
            key={t.href}
            href={t.href}
            aria-current={t.active ? "page" : undefined}
            className={cn(
              "flex min-h-10 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 font-medium transition-colors md:min-h-8",
              t.active ? "bg-background text-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {t.label}
            {t.count ? <span className="tabular-nums">({t.count})</span> : null}
          </Link>
        ))}
      </div>
    </ScrollRow>
  );
}
