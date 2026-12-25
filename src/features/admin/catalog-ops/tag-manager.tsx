"use client";

import { Trash2 } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/features/admin/ui/button";
import { Card } from "@/features/admin/ui/card";
import { useConfirm } from "@/features/admin/ui/confirm";
import { Dialog, DialogContent } from "@/features/admin/ui/dialog";
import { focusInvalid } from "@/features/admin/ui/form-parts";
import { Field, Input } from "@/features/admin/ui/input";
import { offline } from "@/features/admin/ui/offline";
import { createTag, deleteTag, updateTag } from "./actions";
import { slugify } from "./slug";

export type AdminTag = { id: string; name: string; slug: string; productCount: number };

/** With fewer tags than this all of them are in view anyway. */
const SEARCH_FROM = 20;

export function TagManager({ tags }: { tags: AdminTag[] }) {
  const [confirm, confirmDialog] = useConfirm();
  const [adding, startAdding] = useTransition();
  const [removing, startRemoving] = useTransition();
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("");
  const [editing, setEditing] = useState<AdminTag | null>(null);
  const q = filter.trim().toLowerCase();
  const shown = q ? tags.filter((t) => t.name.toLowerCase().includes(q) || t.slug.includes(q)) : tags;

  async function remove(tag: AdminTag) {
    const ok = await confirm({
      title: `«${tag.name}» шошгыг устгах уу?`,
      description: tag.productCount ? `${tag.productCount} бараанаас хасагдана.` : "Ямар ч бараанд ашиглагдаагүй.",
      confirmLabel: "Устгах",
      destructive: true,
    });
    if (!ok) return;
    startRemoving(async () => {
      const r = await deleteTag(tag.id).catch(offline);
      if ("error" in r) toast.error(r.error);
      else toast.success("Шошго устлаа.");
    });
  }

  return (
    <Card className="space-y-4 p-5 sm:p-6">
      {confirmDialog}
      <form
        className="flex max-w-md gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) return;
          setError("");
          startAdding(async () => {
            const r = await createTag({ name: name.trim(), slug: "" }).catch(offline);
            if ("error" in r) return setError(r.error);
            toast.success("Шошго нэмэгдлээ.");
            setName("");
          });
        }}
      >
        <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} aria-label="Шинэ шошгын нэр" aria-invalid={!!error} placeholder="Жишээ: Шинэ ирсэн, бэлэг…" />
        <Button type="submit" className="h-11 md:h-10" loading={adding} disabled={!name.trim()}>
          Нэмэх
        </Button>
      </form>
      {error ? (
        <p role="alert" className="rounded-md bg-danger/10 px-3 py-2 text-sm text-danger">
          {error}
        </p>
      ) : null}

      {tags.length > SEARCH_FROM ? (
        <Input type="search" value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Шошго хайх" placeholder="Нэр, slug-аар хайх…" className="max-w-md" />
      ) : null}

      {shown.length === 0 ? (
        <p className="text-sm text-muted-foreground">{tags.length ? "Тохирох шошго алга." : "Одоогоор шошго алга. Дээрх талбараас эхнийхээ нэмнэ үү."}</p>
      ) : (
        <ul className="flex flex-wrap gap-2">
          {shown.map((t) => (
            <li key={t.id} className="flex items-center rounded-full bg-secondary text-sm">
              <button type="button" onClick={() => setEditing(t)} title={`${t.name}: засах`} className="flex min-h-9 items-center gap-2 rounded-l-full pl-3.5 pr-1.5 hover:underline">
                {t.name}
                <span className="text-xs tabular-nums text-muted-foreground">{t.productCount}</span>
              </button>
              <button
                type="button"
                disabled={removing}
                onClick={() => void remove(t)}
                aria-label={`${t.name}: устгах`}
                className="flex size-9 items-center justify-center rounded-r-full text-muted-foreground transition-colors hover:text-danger disabled:opacity-50"
              >
                <Trash2 className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <Dialog open={!!editing} onOpenChange={(open) => !open && setEditing(null)}>
        {editing ? <EditTag key={editing.id} tag={editing} onDone={() => setEditing(null)} /> : null}
      </Dialog>
    </Card>
  );
}

function EditTag({ tag, onDone }: { tag: AdminTag; onDone: () => void }) {
  const [pending, start] = useTransition();
  const [name, setName] = useState(tag.name);
  const [slug, setSlug] = useState(tag.slug);
  const [errors, setErrors] = useState<{ name?: string; slug?: string }>({});
  return (
    <DialogContent
      title="Шошго засах"
      description={tag.productCount ? `${tag.productCount} бараанд ашиглагдаж байна.` : "Ямар ч бараанд ашиглагдаагүй."}
      footer={
        <>
          <Button type="button" variant="secondary" disabled={pending} onClick={onDone}>
            Болих
          </Button>
          <Button type="submit" form="tag-form" loading={pending} disabled={!name.trim()}>
            Хадгалах
          </Button>
        </>
      }
    >
      <form
        id="tag-form"
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          setErrors({});
          start(async () => {
            const r = await updateTag({ id: tag.id, name, slug }).catch(offline);
            if ("error" in r) {
              setErrors({ [r.field ?? "name"]: r.error });
              return focusInvalid("#tag-form");
            }
            toast.success("Шошго хадгалагдлаа.");
            onDone();
          });
        }}
      >
        <Field label="Нэр" htmlFor="tag-name" error={errors.name}>
          <Input id="tag-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} required aria-invalid={!!errors.name} />
        </Field>
        <Field label="Slug" htmlFor="tag-slug" hint="Дэлгүүрийн хаягт харагдана. Хоосон бол нэрнээс нь үүснэ." error={errors.slug}>
          <Input id="tag-slug" value={slug} onChange={(e) => setSlug(e.target.value)} maxLength={80} placeholder={slugify(name)} className="font-mono" aria-invalid={!!errors.slug} />
        </Field>
      </form>
    </DialogContent>
  );
}
