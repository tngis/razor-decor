import { cn } from "@/lib/utils";

/**
 * Admin lists, the vonscent way: a table from `md` up, a stack of cards on a
 * phone. Seven columns squeezed into 375px either scroll sideways (and hide the
 * column you needed) or wrap every cell into an unreadable column of words.
 *
 * Server-rendered pages, so the switch is CSS: both trees are in the HTML and
 * one is `display: none`. Row controls that are heavy (dialogs, forms) must
 * mount their dialog only while open, as `ProductRowActions` does.
 */
export function DesktopTable({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("hidden overflow-x-auto rounded-lg border bg-background md:block", className)}>{children}</div>;
}

export function MobileCards({ children, label, className }: { children: React.ReactNode; label: string; className?: string }) {
  return (
    <ul aria-label={label} className={cn("flex flex-col gap-2 md:hidden", className)}>
      {children}
    </ul>
  );
}

export function MobileCard({ children, className }: { children: React.ReactNode; className?: string }) {
  return <li className={cn("flex flex-col gap-3 rounded-lg border bg-background p-4 text-sm", className)}>{children}</li>;
}

/** Up to three label/value pairs under a card's heading (vonscent product card). */
export function CardStats({ items, className }: { items: { label: string; value: React.ReactNode }[]; className?: string }) {
  return (
    <dl className={cn("grid gap-2", items.length >= 3 ? "grid-cols-3" : "grid-cols-2", className)}>
      {items.map((i) => (
        <div key={i.label} className="min-w-0">
          <dt className="text-xs text-muted-foreground">{i.label}</dt>
          <dd className="truncate tabular-nums">{i.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Empty state shared by both layouts, shown once. */
export function ListEmpty({ children }: { children: React.ReactNode }) {
  return <p className="rounded-lg border bg-background p-8 text-center text-sm text-muted-foreground">{children}</p>;
}
