"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/features/admin/ui/button";
import { Input } from "@/features/admin/ui/input";
import { MultiCheck } from "@/features/admin/ui/multi-check";
import { offline } from "@/features/admin/ui/offline";
import { createTag } from "./actions";

export type Tag = { id: string; name: string };

/** The product's tags out of all there are. A name that is not there yet can be added on the spot. */
export function TagsPicker({ allTags, selected, onChange }: { allTags: Tag[]; selected: string[]; onChange: (tagIds: string[]) => void }) {
  const [tags, setTags] = useState(allTags);
  const [name, setName] = useState("");
  const [pending, start] = useTransition();
  const toggle = (id: string) => onChange(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);

  function add() {
    const wanted = name.trim();
    if (!wanted) return;
    start(async () => {
      const r = await createTag(wanted).catch(offline);
      if ("error" in r) {
        toast.error(r.error);
        return;
      }
      setTags((all) => (all.some((t) => t.id === r.tag.id) ? all : [...all, r.tag]));
      if (!selected.includes(r.tag.id)) onChange([...selected, r.tag.id]);
      setName("");
    });
  }

  return (
    <div className="space-y-3">
      <p className="text-sm font-medium leading-none">Шошго (олон сонголт)</p>
      <MultiCheck label="Шошго" options={tags.map((t) => ({ value: t.id, label: t.name }))} selected={selected} onToggle={toggle} empty="Одоогоор шошго алга. Доор шинээр нэмнэ үү." />
      <div className="flex max-w-md gap-2">
        <Input
          aria-label="Шинэ шошго"
          placeholder="Шинэ шошго…"
          maxLength={40}
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== "Enter") return;
            e.preventDefault();
            add();
          }}
        />
        <Button type="button" variant="secondary" className="h-11 md:h-10" loading={pending} disabled={!name.trim()} onClick={add}>
          Нэмэх
        </Button>
      </div>
    </div>
  );
}
