"use client";

import { Search } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { cn } from "@/lib/utils";
import { Button } from "./button";
import { Input } from "./input";

/**
 * A list's search. It searches as you type (300 ms after the last letter) and
 * keeps the words in `?q=`, back on the first page. `button` adds «Хайх» for
 * the lists people search all day, where some still reach for it.
 */
export function SearchField({
  label,
  placeholder,
  button = false,
  className,
}: {
  label: string;
  placeholder: string;
  button?: boolean;
  className?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const urlQ = params.get("q") ?? "";
  const [q, setQ] = useState(urlQ);
  const [seen, setSeen] = useState(urlQ);
  /** The words of the last search made from here. */
  const [asked, setAsked] = useState(urlQ);
  const [pending, startTransition] = useTransition();
  const timer = useRef<number | undefined>(undefined);

  // The back button or a «Цэвэрлэх» link changed the words. When it is only the
  // field's own search that has arrived, the letters typed since must stay.
  if (urlQ !== seen) {
    setSeen(urlQ);
    if (urlQ !== asked) {
      setAsked(urlQ);
      setQ(urlQ);
    }
  }

  // Neither must a search still waiting put the old words back.
  const waiting = asked !== q.trim();
  useEffect(() => {
    if (!waiting) window.clearTimeout(timer.current);
  }, [waiting]);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  function search(value: string) {
    setAsked(value);
    const next = new URLSearchParams(params.toString());
    if (value) next.set("q", value);
    else next.delete("q");
    next.delete("page");
    const qs = next.toString();
    startTransition(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  }

  return (
    <form
      role="search"
      aria-busy={pending}
      className={cn("flex w-full gap-2 transition-opacity md:w-80 md:shrink-0", pending && "opacity-60", className)}
      onSubmit={(e) => {
        e.preventDefault();
        window.clearTimeout(timer.current);
        search(q.trim());
      }}
    >
      <div className="relative min-w-0 flex-1">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input
          type="search"
          enterKeyHint="search"
          aria-label={label}
          placeholder={placeholder}
          value={q}
          maxLength={60}
          onChange={(e) => {
            const value = e.target.value;
            setQ(value);
            window.clearTimeout(timer.current);
            timer.current = window.setTimeout(() => search(value.trim()), 300);
          }}
          className="pl-9"
        />
      </div>
      {button ? (
        <Button type="submit" variant="secondary" className="h-11 md:h-10">
          Хайх
        </Button>
      ) : null}
    </form>
  );
}
