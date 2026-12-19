"use client";

import { Search } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

export function SearchBox({ autoFocus, onDone }: { autoFocus?: boolean; onDone?: () => void }) {
  const router = useRouter();
  const params = useSearchParams();
  const [q, setQ] = useState(params.get("q") ?? "");
  return (
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        if (!q.trim()) return;
        router.push(`/search?q=${encodeURIComponent(q.trim())}`);
        onDone?.();
      }}
      className="flex h-11 items-center gap-2.5 rounded bg-muted px-3.5"
    >
      <Search className="size-[18px] text-muted-foreground" aria-hidden />
      <input
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Бүтээгдэхүүн хайх"
        aria-label="Бүтээгдэхүүн хайх"
        autoFocus={autoFocus}
        className="min-w-0 flex-1 bg-transparent text-sm outline-none"
      />
    </form>
  );
}
