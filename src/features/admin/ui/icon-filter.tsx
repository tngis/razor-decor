"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";
import { cn } from "@/lib/utils";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "./dropdown-menu";

/** Changes one of the list's filters in the URL, back on the first page. `pending` until the new list is here. */
export function useUrlFilter() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();
  function set(patch: Record<string, string>) {
    const next = new URLSearchParams(params.toString());
    for (const [key, value] of Object.entries(patch)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    next.delete("page");
    const qs = next.toString();
    startTransition(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  }
  return { params, set, pending };
}

export const iconFilterClass = (on: boolean) =>
  cn(
    "grid size-11 shrink-0 place-items-center rounded-md transition-colors md:size-10 [&_svg]:size-4",
    on ? "bg-cta text-cta-foreground" : "bg-secondary text-muted-foreground hover:text-foreground",
  );

/**
 * A list's lesser filter or its order, as an icon with a menu, so that the
 * toolbar stays one line on a phone. Filled while it is not on its default,
 * which is the option with the value "".
 */
export function IconFilter({
  icon,
  label,
  options,
  value,
  onSelect,
}: {
  icon: React.ReactNode;
  label: string;
  options: readonly { value: string; label: string }[];
  value: string;
  onSelect: (value: string) => void;
}) {
  const current = options.find((o) => o.value === value) ?? options[0];
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" aria-label={`${label}: ${current.label}`} title={`${label}: ${current.label}`} className={iconFilterClass(current.value !== "")}>
          {icon}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="min-w-52">
        {options.map((o) => (
          <DropdownMenuItem key={o.value} onSelect={() => onSelect(o.value)} className={cn("max-md:min-h-11", o !== current && "text-muted-foreground")}>
            <span aria-hidden className={cn("size-1.5 rounded-full", o === current && "bg-foreground")} />
            {o.label}
            {o === current ? <span className="sr-only">(сонгосон)</span> : null}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
