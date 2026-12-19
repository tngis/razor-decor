import Link from "next/link";
import { cn } from "@/lib/utils";

/** Server-rendered prev/next pager. `page` is 0-based. */
export function Pager({ page, perPage, total, href }: { page: number; perPage: number; total: number; href: (page: number) => string }) {
  const pages = Math.max(1, Math.ceil(total / perPage));
  if (pages <= 1) return null;
  const link = (p: number, label: string, disabled: boolean) =>
    disabled ? (
      <span className="rounded border border-border px-3 py-1.5 text-muted-foreground" aria-disabled="true">{label}</span>
    ) : (
      <Link href={href(p)} className={cn("rounded border border-border-strong px-3 py-1.5 hover:border-foreground")}>{label}</Link>
    );
  return (
    <nav className="flex items-center justify-between gap-3 text-sm" aria-label="Хуудаслалт">
      <span className="text-muted-foreground">
        {page * perPage + 1}–{Math.min(total, (page + 1) * perPage)} / {total}
      </span>
      <div className="flex items-center gap-2">
        {link(page - 1, "← Өмнөх", page <= 0)}
        <span className="px-2">{page + 1} / {pages}</span>
        {link(page + 1, "Дараах →", page >= pages - 1)}
      </div>
    </nav>
  );
}
