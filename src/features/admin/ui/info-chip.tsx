import Link from "next/link";
import { cn } from "@/lib/utils";

/** One fact about a card of a list (a date, an order), instead of a long grey line joined with dots. */
export function InfoChip({ icon: Icon, href, children }: { icon: React.ComponentType<{ className?: string }>; href?: string; children: React.ReactNode }) {
  const className = "inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-secondary px-2.5 py-0.5 text-xs tabular-nums";
  const body = (
    <>
      <Icon className="size-3.5 shrink-0" aria-hidden />
      {children}
    </>
  );
  return href ? (
    <Link href={href} className={cn(className, "transition-colors hover:bg-accent")}>
      {body}
    </Link>
  ) : (
    <span className={className}>{body}</span>
  );
}
