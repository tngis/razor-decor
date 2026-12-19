"use client";

import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/misc";
import { cn } from "@/lib/utils";
import { saveHomeSections } from "./actions";
import { DEFAULT_HOME_SECTIONS, HOME_BLOCK_META, homeSectionsSchema, withAllBlocks, type HomeSection } from "./home-sections";

type Row = HomeSection & { key: string };

let seq = 0;
const withKeys = (list: HomeSection[]): Row[] => list.map((s) => ({ ...s, key: `r${seq++}` }));

export function HomeSectionsEditor({ initial, categories }: { initial: HomeSection[]; categories: { id: string; name: string }[] }) {
  const [rows, setRows] = useState<Row[]>(() => withKeys(initial));
  const [dirty, setDirty] = useState(false);
  const [pending, start] = useTransition();

  const update = (fn: (r: Row[]) => Row[]) => {
    setRows(fn);
    setDirty(true);
  };
  const patch = (key: string, p: Partial<HomeSection>) => update((rs) => rs.map((r) => (r.key === key ? { ...r, ...p } : r)));
  const move = (i: number, d: -1 | 1) =>
    update((rs) => {
      const j = i + d;
      if (j < 0 || j >= rs.length) return rs;
      const next = [...rs];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });

  function save() {
    const payload = rows.map((r) => ({ type: r.type, enabled: r.enabled, title: r.title?.trim() || undefined, categoryId: r.categoryId, limit: r.limit }));
    const parsed = homeSectionsSchema.safeParse(payload);
    if (!parsed.success) return void toast.error(parsed.error.issues[0]?.message ?? "Буруу утга");
    start(async () => {
      const r = await saveHomeSections(parsed.data);
      if ("error" in r) return void toast.error(r.error);
      setDirty(false);
      toast.success("Хадгаллаа. Нүүр хуудас шинэчлэгдлээ.");
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded border bg-muted/40 px-4 py-3 text-sm text-muted-foreground">
        Hero слайд үргэлж хамгийн дээр харагдана (Hero хэсгээс удирдана). Доорх хэсгүүд энэ дарааллаар гарна.
      </div>
      <ol className="flex flex-col gap-3">
        {rows.map((r, i) => {
          const meta = HOME_BLOCK_META[r.type];
          const catName = categories.find((c) => c.id === r.categoryId)?.name;
          return (
            <li key={r.key} className={cn("flex flex-col gap-3 rounded border p-4", !r.enabled && "bg-muted/40")}>
              <div className="flex flex-wrap items-center gap-3">
                <span className="w-6 text-center text-sm font-semibold text-muted-foreground">{i + 1}</span>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={r.enabled}
                    onChange={(e) => patch(r.key, { enabled: e.target.checked })}
                    className="size-5 accent-foreground"
                    aria-label={`${meta.label} харуулах`}
                  />
                  <span className="font-semibold">{meta.label}</span>
                </label>
                {!r.enabled ? <Badge>Нуусан</Badge> : null}
                <span className="hidden text-sm text-muted-foreground sm:inline">{meta.description}</span>
                <div className="ml-auto flex items-center gap-1">
                  <Button type="button" variant="ghost" size="sm" aria-label="Дээш" disabled={i === 0} onClick={() => move(i, -1)}>
                    <ArrowUp />
                  </Button>
                  <Button type="button" variant="ghost" size="sm" aria-label="Доош" disabled={i === rows.length - 1} onClick={() => move(i, 1)}>
                    <ArrowDown />
                  </Button>
                  {meta.multiple ? (
                    <Button type="button" variant="ghost" size="sm" aria-label="Хасах" onClick={() => update((rs) => rs.filter((x) => x.key !== r.key))}>
                      <Trash2 className="text-danger" />
                    </Button>
                  ) : null}
                </div>
              </div>
              <div className="grid gap-3 pl-9 sm:grid-cols-[minmax(0,2fr)_minmax(0,2fr)_110px]">
                <Input
                  aria-label="Гарчиг"
                  value={r.title ?? ""}
                  placeholder={meta.defaultTitle || catName || "Гарчиг (ангиллын нэр)"}
                  maxLength={80}
                  onChange={(e) => patch(r.key, { title: e.target.value })}
                />
                {r.type === "category_products" ? (
                  <Select aria-label="Ангилал" value={r.categoryId ?? ""} onChange={(e) => patch(r.key, { categoryId: e.target.value || undefined })}>
                    <option value="">Ангилал сонгох…</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </Select>
                ) : (
                  <span className="hidden sm:block" />
                )}
                {meta.defaultLimit ? (
                  <Input
                    aria-label="Барааны тоо"
                    type="number"
                    min={1}
                    max={24}
                    value={r.limit ?? meta.defaultLimit}
                    onChange={(e) => patch(r.key, { limit: Math.max(1, Math.min(24, Number(e.target.value) || 1)) })}
                  />
                ) : null}
              </div>
            </li>
          );
        })}
      </ol>
      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={!categories.length}
          onClick={() => update((rs) => [...rs, ...withKeys([{ type: "category_products", enabled: true, categoryId: categories[0]?.id, limit: 8 }])])}
        >
          <Plus /> Ангиллын бараа нэмэх
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => {
            if (confirm("Анхны байдал руу буцаах уу? (Хадгалах дарсны дараа хэрэгжинэ)")) update(() => withKeys(withAllBlocks(DEFAULT_HOME_SECTIONS)));
          }}
        >
          Анхны байдал
        </Button>
        <Button type="button" className="ml-auto" disabled={pending || !dirty} onClick={save}>
          {pending ? "Хадгалж байна…" : "Хадгалах"}
        </Button>
      </div>
    </div>
  );
}
