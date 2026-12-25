"use client";

import { Star } from "lucide-react";
import { IconFilter, useUrlFilter } from "@/features/admin/ui/icon-filter";
import { SearchField } from "@/features/admin/ui/search-field";

const RATINGS = [{ value: "", label: "Бүх үнэлгээ" }, ...[5, 4, 3, 2, 1].map((n) => ({ value: String(n), label: `${n} од` }))];

export function ReviewsToolbar() {
  const { params, set, pending } = useUrlFilter();
  return (
    <div aria-busy={pending} className={pending ? "flex gap-2 opacity-60 transition-opacity" : "flex gap-2 transition-opacity"}>
      <SearchField label="Барааны нэрээр хайх" placeholder="Барааны нэрээр хайх…" className="min-w-0 flex-1 md:flex-none" />
      <IconFilter icon={<Star aria-hidden />} label="Үнэлгээ" value={params.get("rating") ?? ""} onSelect={(rating) => set({ rating })} options={RATINGS} />
    </div>
  );
}
