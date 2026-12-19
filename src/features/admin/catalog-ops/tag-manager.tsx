"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { createTag, deleteTag, updateTag } from "./actions";
import { slugify } from "./slug";

export type AdminTagRow = { id: string; name: string; slug: string; productCount: number };

export function TagCreateForm() {
  const [pending, start] = useTransition();
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  return (
    <form
      className="flex flex-col gap-3 rounded border p-4 sm:flex-row sm:items-end"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await createTag({ name, slug });
          if ("error" in r) toast.error(r.error);
          else {
            toast.success("Tag нэмлээ");
            setName("");
            setSlug("");
          }
        });
      }}
    >
      <div className="flex flex-1 flex-col gap-1.5">
        <Label htmlFor="tag-name">Нэр</Label>
        <Input id="tag-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Жишээ: Шинэ ирсэн" maxLength={60} required />
      </div>
      <div className="flex flex-1 flex-col gap-1.5">
        <Label htmlFor="tag-slug">Slug</Label>
        <Input id="tag-slug" value={slug} onChange={(e) => setSlug(e.target.value)} placeholder={slugify(name) || "автоматаар үүснэ"} maxLength={80} className="font-mono" />
      </div>
      <Button type="submit" disabled={pending || !name.trim()}>Нэмэх</Button>
    </form>
  );
}

function TagRow({ tag }: { tag: AdminTagRow }) {
  const [pending, start] = useTransition();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(tag.name);
  const [slug, setSlug] = useState(tag.slug);

  if (editing) {
    return (
      <tr className="bg-muted/50">
        <td className="px-4 py-2">
          <Input aria-label="Нэр" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} className="h-9" />
        </td>
        <td className="px-4 py-2">
          <Input aria-label="Slug" value={slug} onChange={(e) => setSlug(e.target.value)} maxLength={80} className="h-9 font-mono" />
        </td>
        <td className="px-4 py-2">{tag.productCount}</td>
        <td className="px-4 py-2">
          <div className="flex justify-end gap-2">
            <Button
              size="sm"
              disabled={pending || !name.trim()}
              onClick={() =>
                start(async () => {
                  const r = await updateTag({ id: tag.id, name, slug });
                  if ("error" in r) toast.error(r.error);
                  else {
                    toast.success("Хадгаллаа");
                    setEditing(false);
                  }
                })
              }
            >
              Хадгалах
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={pending}
              onClick={() => {
                setName(tag.name);
                setSlug(tag.slug);
                setEditing(false);
              }}
            >
              Болих
            </Button>
          </div>
        </td>
      </tr>
    );
  }

  return (
    <tr className="hover:bg-muted/50">
      <td className="px-4 py-3 font-semibold">{tag.name}</td>
      <td className="px-4 py-3 font-mono text-muted-foreground">{tag.slug}</td>
      <td className="px-4 py-3">{tag.productCount}</td>
      <td className="px-4 py-3">
        <div className="flex justify-end gap-2">
          <Button size="sm" variant="outline" disabled={pending} onClick={() => setEditing(true)}>
            Засах
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="text-danger"
            disabled={pending}
            onClick={() => {
              const warn = tag.productCount
                ? `"${tag.name}" tag-ийг устгах уу? ${tag.productCount} бараанаас энэ tag хасагдана.`
                : `"${tag.name}" tag-ийг устгах уу?`;
              if (!confirm(warn)) return;
              start(async () => {
                const r = await deleteTag(tag.id);
                if ("error" in r) toast.error(r.error);
                else toast.success("Устгалаа");
              });
            }}
          >
            Устгах
          </Button>
        </div>
      </td>
    </tr>
  );
}

export function TagsTable({ tags }: { tags: AdminTagRow[] }) {
  const [filter, setFilter] = useState("");
  const q = filter.trim().toLowerCase();
  const rows = q ? tags.filter((t) => t.name.toLowerCase().includes(q) || t.slug.includes(q)) : tags;
  return (
    <div className="flex flex-col gap-4">
      <Input placeholder="Нэр, slug-аар хайх" value={filter} onChange={(e) => setFilter(e.target.value)} className="max-w-sm" aria-label="Tag хайх" />
      <div className="overflow-x-auto rounded border">
        <table className="w-full text-sm">
          <thead className="bg-muted text-left">
            <tr>
              <th className="whitespace-nowrap px-4 py-3 font-semibold">Нэр</th>
              <th className="whitespace-nowrap px-4 py-3 font-semibold">Slug</th>
              <th className="whitespace-nowrap px-4 py-3 font-semibold">Бараа</th>
              <th className="px-4 py-3"><span className="sr-only">Үйлдэл</span></th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {rows.map((t) => (
              <TagRow key={`${t.id}:${t.name}:${t.slug}`} tag={t} />
            ))}
          </tbody>
        </table>
        {!rows.length ? <p className="p-6 text-center text-muted-foreground">Tag алга</p> : null}
      </div>
    </div>
  );
}
