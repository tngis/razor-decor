"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Plus, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createTag, setProductTags } from "./actions";

type Tag = { id: string; name: string };

export function TagsPicker({
  productId,
  allTags,
  initialSelected,
  onChange,
}: {
  productId?: string;
  allTags: Tag[];
  initialSelected: string[];
  /** Embedded in the new-product form: no own save button, the selection is reported here instead. */
  onChange?: (tagIds: string[]) => void;
}) {
  const [tags, setTags] = useState(allTags);
  const [selected, setSelected] = useState(initialSelected);
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  });
  useEffect(() => {
    onChangeRef.current?.(selected);
  }, [selected]);
  const [query, setQuery] = useState("");
  const [dirty, setDirty] = useState(false);
  const [pending, start] = useTransition();

  const q = query.trim().toLowerCase();
  const suggestions = tags.filter((t) => !selected.includes(t.id) && (!q || t.name.toLowerCase().includes(q))).slice(0, 12);
  const exact = tags.some((t) => t.name.toLowerCase() === q);

  const toggle = (id: string) => {
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
    setDirty(true);
  };

  function addNew() {
    start(async () => {
      const r = await createTag(query);
      if ("error" in r) {
        toast.error(r.error);
        return;
      }
      setTags((ts) => (ts.some((t) => t.id === r.tag.id) ? ts : [...ts, r.tag]));
      setSelected((s) => (s.includes(r.tag.id) ? s : [...s, r.tag.id]));
      setDirty(true);
      setQuery("");
    });
  }

  function save() {
    start(async () => {
      if (!productId) return;
      const r = await setProductTags(productId, selected);
      if ("error" in r) toast.error(r.error);
      else {
        setDirty(false);
        toast.success("Шошго хадгалагдлаа");
      }
    });
  }

  return (
    <section className="flex flex-col gap-3 rounded border p-5">
      <h2 className="text-lg font-semibold">Шошго</h2>
      <div className="flex flex-wrap gap-2">
        {selected.length === 0 ? <span className="text-sm text-muted-foreground">Шошго сонгоогүй</span> : null}
        {selected.map((id) => {
          const t = tags.find((x) => x.id === id);
          return (
            <span key={id} className="inline-flex items-center gap-1 rounded-full bg-foreground py-1 pl-3 pr-1.5 text-sm text-background">
              {t?.name ?? "?"}
              <button type="button" aria-label={`${t?.name ?? ""} хасах`} className="rounded-full p-0.5 hover:bg-background/20" onClick={() => toggle(id)}>
                <X className="size-3.5" aria-hidden />
              </button>
            </span>
          );
        })}
      </div>
      <Input
        aria-label="Шошго хайх"
        placeholder="Шошго хайх эсвэл шинээр бичих"
        className="h-9 max-w-sm text-sm"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== "Enter") return;
          e.preventDefault();
          if (suggestions[0] && (exact || !q)) toggle(suggestions[0].id);
          else if (q && !exact) addNew();
        }}
      />
      <div className="flex flex-wrap gap-2">
        {suggestions.map((t) => (
          <button key={t.id} type="button" className="rounded-full border border-border-strong px-3 py-1 text-sm hover:bg-muted" onClick={() => toggle(t.id)}>
            {t.name}
          </button>
        ))}
        {q && !exact ? (
          <Button type="button" size="sm" variant="ghost" disabled={pending} onClick={addNew}>
            <Plus aria-hidden /> “{query.trim()}” шинээр үүсгэх
          </Button>
        ) : null}
      </div>
      {onChange ? null : (
        <div className="flex items-center gap-3">
          <Button type="button" size="sm" disabled={pending || !dirty} onClick={save}>Шошго хадгалах</Button>
          {dirty ? <span className="text-sm text-warning">Хадгалаагүй өөрчлөлт байна</span> : null}
        </div>
      )}
    </section>
  );
}
