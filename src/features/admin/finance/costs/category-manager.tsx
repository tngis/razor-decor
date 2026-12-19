"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { saveCostCategory } from "./actions";

type Category = { id: string; code: string; name: string; sort: number; isActive: boolean };

/** Super admin: rename / reorder / hide cost categories, add new ones. */
export function CategoryManager({ categories }: { categories: Category[] }) {
  const nextSort = (categories.at(-1)?.sort ?? 0) + 10;
  return (
    <div className="flex flex-col gap-2">
      <div className="hidden grid-cols-[minmax(0,1fr)_10rem_6rem_7rem_auto] gap-2 px-1 text-xs text-muted-foreground sm:grid">
        <span>Нэр</span>
        <span>Код</span>
        <span>Дараалал</span>
        <span>Төлөв</span>
        <span />
      </div>
      {categories.map((c) => (
        <CategoryRow key={c.id} category={c} />
      ))}
      <CategoryRow key={`new-${nextSort}`} category={{ id: "", code: "", name: "", sort: nextSort, isActive: true }} />
    </div>
  );
}

function CategoryRow({ category }: { category: Category }) {
  const router = useRouter();
  const isNew = !category.id;
  const [name, setName] = useState(category.name);
  const [code, setCode] = useState(category.code);
  const [sort, setSort] = useState(String(category.sort));
  const [isActive, setActive] = useState(category.isActive);
  const [pending, start] = useTransition();
  const dirty = name !== category.name || code !== category.code || sort !== String(category.sort) || isActive !== category.isActive;

  function save() {
    start(async () => {
      const r = await saveCostCategory({ id: category.id || undefined, name, code, sort: Number(sort), isActive });
      if ("error" in r) return void toast.error(r.error);
      toast.success(isNew ? "Ангилал нэмлээ" : "Хадгаллаа");
      if (isNew) {
        setName("");
        setCode("");
      }
      router.refresh();
    });
  }

  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-[minmax(0,1fr)_10rem_6rem_7rem_auto] sm:items-center">
      <Input aria-label="Нэр" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder={isNew ? "Шинэ ангилал" : undefined} className="col-span-2 h-9 text-sm sm:col-span-1" />
      <Input aria-label="Код" value={code} onChange={(e) => setCode(e.target.value.toLowerCase())} maxLength={40} placeholder="latin_code" disabled={!isNew} className="h-9 font-mono text-xs" />
      <Input aria-label="Дараалал" inputMode="numeric" value={sort} onChange={(e) => setSort(e.target.value.replace(/[^\d]/g, ""))} className="h-9 text-sm" />
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={isActive} onChange={(e) => setActive(e.target.checked)} className="size-4" />
        Идэвхтэй
      </label>
      <Button size="sm" variant={isNew ? "primary" : "outline"} disabled={pending || !dirty || !name.trim() || (isNew && !code)} onClick={save}>
        {isNew ? "Нэмэх" : "Хадгалах"}
      </Button>
    </div>
  );
}
