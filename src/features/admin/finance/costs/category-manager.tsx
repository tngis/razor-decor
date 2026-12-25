"use client";

import { Pencil, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Badge } from "@/features/admin/ui/badge";
import { Button } from "@/features/admin/ui/button";
import { Dialog, DialogContent } from "@/features/admin/ui/dialog";
import { focusInvalid } from "@/features/admin/ui/form-parts";
import { Field, Input } from "@/features/admin/ui/input";
import { CheckRow } from "@/features/admin/ui/multi-check";
import { offline } from "@/features/admin/ui/offline";
import { saveCostCategory } from "./actions";
import type { CostCategory } from "./queries";
import { categorySchema, type CategoryInput } from "./schemas";

/** The names costs are filed under. One that has been used can be put out of use, never deleted. */
export function CategoryManager({ categories }: { categories: CostCategory[] }) {
  const [editing, setEditing] = useState<CostCategory | "new" | null>(null);
  return (
    <div className="space-y-3">
      <ul className="-mx-2">
        {categories.map((c) => (
          <li key={c.id} className="flex items-center gap-3 rounded-lg p-2 transition-colors hover:bg-muted/50">
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-2 text-sm font-medium">
                <span className="truncate">{c.name}</span>
                {c.isActive ? null : <Badge>Идэвхгүй</Badge>}
              </p>
              <p className="truncate font-mono text-xs text-muted-foreground">{c.code}</p>
            </div>
            <Button variant="ghost" size="icon" className="size-9" aria-label={`«${c.name}»: засах`} onClick={() => setEditing(c)}>
              <Pencil aria-hidden />
            </Button>
          </li>
        ))}
      </ul>
      <Button variant="secondary" size="sm" onClick={() => setEditing("new")}>
        <Plus aria-hidden /> Ангилал нэмэх
      </Button>
      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        {editing ? (
          <CategoryDialog
            key={editing === "new" ? "new" : editing.id}
            category={editing === "new" ? null : editing}
            nextSort={Math.max(0, ...categories.map((c) => c.sort)) + 10}
            onDone={() => setEditing(null)}
          />
        ) : null}
      </Dialog>
    </div>
  );
}

function CategoryDialog({ category, nextSort, onDone }: { category: CostCategory | null; nextSort: number; onDone: () => void }) {
  const router = useRouter();
  const [name, setName] = useState(category?.name ?? "");
  const [code, setCode] = useState(category?.code ?? "");
  const [sort, setSort] = useState(String(category?.sort ?? nextSort));
  const [isActive, setActive] = useState(category?.isActive ?? true);
  const [errors, setErrors] = useState<Partial<Record<keyof CategoryInput, string>>>({});
  const [pending, start] = useTransition();

  function wrong(next: typeof errors) {
    setErrors(next);
    focusInvalid("#cost-category");
  }
  function submit() {
    const parsed = categorySchema.safeParse({ id: category?.id, name, code, sort: sort === "" ? undefined : Number(sort), isActive });
    if (!parsed.success) {
      const next: typeof errors = {};
      for (const issue of parsed.error.issues) next[issue.path[0] as keyof CategoryInput] ??= issue.message;
      return wrong(next);
    }
    setErrors({});
    start(async () => {
      const r = await saveCostCategory(parsed.data).catch(offline);
      if ("error" in r) return r.field ? wrong({ [r.field]: r.error }) : void toast.error(r.error);
      toast.success(category ? "Ангилал хадгалагдлаа." : "Ангилал нэмэгдлээ.");
      onDone();
      router.refresh();
    });
  }

  return (
    <DialogContent
      title={category ? "Ангилал засах" : "Ангилал нэмэх"}
      footer={
        <>
          <Button type="button" variant="secondary" disabled={pending} onClick={onDone}>
            Болих
          </Button>
          <Button type="submit" form="cost-category" loading={pending} disabled={!name.trim() || !code.trim()}>
            Хадгалах
          </Button>
        </>
      }
    >
      <form
        id="cost-category"
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <Field label="Нэр" htmlFor="category-name" error={errors.name}>
          <Input id="category-name" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} aria-invalid={!!errors.name} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Код" htmlFor="category-code" hint={category ? "Дараа нь солигдохгүй." : "Латин жижиг үсэг, тоо, _"} error={errors.code}>
            <Input id="category-code" value={code} maxLength={40} placeholder="rent" disabled={!!category} className="font-mono" aria-invalid={!!errors.code} onChange={(e) => setCode(e.target.value.toLowerCase())} />
          </Field>
          <Field label="Дараалал" htmlFor="category-sort" hint="Бага тоо нь эхэнд гарна." error={errors.sort}>
            <Input id="category-sort" inputMode="numeric" value={sort} className="tabular-nums" aria-invalid={!!errors.sort} onChange={(e) => setSort(e.target.value.replace(/\D/g, ""))} />
          </Field>
        </div>
        <CheckRow label="Идэвхтэй" hint="Идэвхгүй бол шинэ зардалд сонгогдохгүй, хуучин нь хэвээр үлдэнэ." checked={isActive} onChange={(e) => setActive(e.target.checked)} />
      </form>
    </DialogContent>
  );
}
