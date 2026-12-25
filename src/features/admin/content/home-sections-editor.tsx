"use client";

import { ChevronDown, ChevronUp, CircleAlert, Eye, EyeOff, Plus, RotateCcw, Star, Trash2 } from "lucide-react";
import Link from "next/link";
import { useId, useRef, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/features/admin/ui/badge";
import { Button } from "@/features/admin/ui/button";
import { useConfirm } from "@/features/admin/ui/confirm";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/features/admin/ui/dropdown-menu";
import { Field, Input } from "@/features/admin/ui/input";
import { offline } from "@/features/admin/ui/offline";
import { Select } from "@/features/admin/ui/select";
import { SettingsCard, useSettings } from "@/features/admin/ui/settings-card";
import { saveHomeSections } from "./actions";
import { DEFAULT_HOME_SECTIONS, HOME_BLOCK_META, homeSectionSchema, withAllBlocks, type HomeSection } from "./home-sections";

export type HomeCategory = { id: string; name: string; active: boolean };
type Row = { key: string; section: HomeSection };
type Result = { ok: true } | { error: string };

const MAX_SECTIONS = 20;
let seq = 0;
const row = (section: HomeSection): Row => ({ key: `s${seq++}`, section });

/**
 * The sections of the home page, a card each, in the order they are shown.
 * Moving, hiding and deleting take effect at once; the texts of a card wait for
 * its own button. All of it is one setting, saved as a whole.
 */
export function HomeSectionsEditor({ initial, categories, cncEnabled }: { initial: HomeSection[]; categories: HomeCategory[]; cncEnabled: boolean }) {
  const [confirm, confirmDialog] = useConfirm();
  const [rows, setRows] = useState(() => initial.map(row));
  const accepted = useRef(rows);
  const latest = useRef(0);
  const list = useRef<HTMLOListElement>(null);

  async function commit(next: Row[]): Promise<Result> {
    const turn = ++latest.current;
    setRows(next);
    const r = await saveHomeSections(next.map((x) => x.section)).catch(offline);
    if (!("error" in r)) accepted.current = next;
    // Refused: back to what the shop has, unless a later change is still on its way.
    else if (turn === latest.current) setRows(accepted.current);
    return r;
  }

  async function act(next: Row[], done?: string) {
    const r = await commit(next);
    if ("error" in r) toast.error(r.error);
    else if (done) toast.success(done);
  }

  function move(i: number, step: -1 | 1) {
    const next = [...rows];
    next.splice(i + step, 0, ...next.splice(i, 1));
    void act(next);
    // The card changes place in the page, which takes the focus off its button; at either end that button rests.
    requestAnimationFrame(() => {
      const buttons = list.current?.children[i + step]?.querySelectorAll<HTMLButtonElement>("[data-move]");
      [...(buttons ?? [])].sort((a) => (Number(a.dataset.move) === step ? -1 : 1)).find((b) => !b.disabled)?.focus();
    });
  }

  function toggle({ key, section }: Row) {
    const enabled = !section.enabled;
    void act(
      rows.map((x) => (x.key === key ? { key, section: { ...section, enabled } } : x)),
      enabled ? "Нүүр хуудсанд гаргалаа." : "Нүүр хуудаснаас нуулаа.",
    );
  }

  function add(category: HomeCategory) {
    const added = row({ type: "category_products", enabled: false, categoryId: category.id, limit: HOME_BLOCK_META.category_products.defaultLimit });
    void act([...rows, added], `«${category.name}» нэмэгдлээ. Байрыг нь тохируулаад нүдэн тэмдгээр харуулна уу.`);
    requestAnimationFrame(() => list.current?.lastElementChild?.scrollIntoView({ block: "center", behavior: "smooth" }));
  }

  async function remove({ key }: Row, title: string) {
    const ok = await confirm({ title: `«${title}» хэсгийг хасах уу?`, description: "Нүүр хуудаснаас шууд алга болно. Бараа нь хэвээр үлдэнэ.", confirmLabel: "Хасах", destructive: true });
    if (ok) void act(rows.filter((x) => x.key !== key), "Хэсгийг хаслаа.");
  }

  async function reset() {
    const ok = await confirm({
      title: "Анхны байдалд нь буцаах уу?",
      description: "Дараалал, гарчиг, барааны тоо анхныхаараа болж, нэмсэн ангиллын хэсгүүд хасагдана. Нүүр хуудсанд шууд солигдоно.",
      confirmLabel: "Буцаах",
      destructive: true,
    });
    // New keys, so what was typed in the cards goes too.
    if (ok) void act(withAllBlocks(DEFAULT_HOME_SECTIONS).map(row), "Анхны байдалд нь буцаалаа.");
  }

  return (
    <div className="space-y-6">
      {confirmDialog}
      <ol ref={list} className="space-y-6">
        {rows.map((r, i) => (
          <li key={r.key}>
            <SectionCard
              section={r.section}
              categories={categories}
              cncEnabled={cncEnabled}
              first={i === 0}
              last={i === rows.length - 1}
              onMove={(step) => move(i, step)}
              onToggle={() => toggle(r)}
              onRemove={(title) => void remove(r, title)}
              onSave={(fields) => commit(rows.map((x) => (x.key === r.key ? { key: r.key, section: { ...r.section, ...fields } } : x)))}
            />
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap items-center gap-2">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="secondary" disabled={!categories.length || rows.length >= MAX_SECTIONS}>
              <Plus />
              Ангиллын хэсэг нэмэх
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            {categories.map((c) => (
              <DropdownMenuItem key={c.id} onSelect={() => add(c)}>
                {categoryLabel(c)}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
        <Button variant="ghost" onClick={() => void reset()}>
          <RotateCcw />
          Анхны байдал
        </Button>
      </div>
    </div>
  );
}

type Fields = Pick<HomeSection, "title" | "categoryId" | "limit">;

const fieldsSchema = homeSectionSchema.pick({ title: true, categoryId: true, limit: true });
const categorySchema = fieldsSchema.refine((v) => v.categoryId, { path: ["categoryId"], message: "Ангилал сонгоно уу" });

function SectionCard({
  section,
  categories,
  cncEnabled,
  first,
  last,
  onMove,
  onToggle,
  onRemove,
  onSave,
}: {
  section: HomeSection;
  categories: HomeCategory[];
  cncEnabled: boolean;
  first: boolean;
  last: boolean;
  onMove: (step: -1 | 1) => void;
  onToggle: () => void;
  onRemove: (title: string) => void;
  onSave: (fields: Fields) => Promise<Result>;
}) {
  const { type, enabled } = section;
  const meta = HOME_BLOCK_META[type];
  const byCategory = type === "category_products";
  const { value, set, errors, card } = useSettings(
    () => ({ title: section.title ?? "", categoryId: section.categoryId ?? "", limit: String(section.limit ?? meta.defaultLimit ?? "") }),
    (v) =>
      (byCategory ? categorySchema : fieldsSchema).safeParse({
        title: v.title.trim() || undefined,
        categoryId: v.categoryId || undefined,
        limit: meta.defaultLimit ? Number(v.limit || NaN) : undefined,
      }),
    onSave,
  );
  const category = categories.find((c) => c.id === section.categoryId);
  const title = section.title || meta.defaultTitle || category?.name || meta.label;
  const id = useId();
  // Why the shop leaves the section out though it is switched on.
  const missing =
    type === "cnc_promo" && !cncEnabled
      ? "CNC захиалга унтраалттай тул нүүр хуудсанд гарахгүй."
      : byCategory && !category
        ? "Ангилал нь устсан тул нүүр хуудсанд гарахгүй."
        : category && !category.active
          ? "Ангилал нь идэвхгүй тул нүүр хуудсанд гарахгүй."
          : null;

  return (
    <SettingsCard
      {...card}
      title={title}
      badge={enabled ? null : <Badge>Нуугдсан</Badge>}
      actions={
        <>
          <Button type="button" variant="ghost" size="icon" data-move={-1} disabled={first} aria-label={`${title}: дээш`} onClick={() => onMove(-1)}>
            <ChevronUp />
          </Button>
          <Button type="button" variant="ghost" size="icon" data-move={1} disabled={last} aria-label={`${title}: доош`} onClick={() => onMove(1)}>
            <ChevronDown />
          </Button>
          <Button type="button" variant="ghost" size="icon" aria-label={`${title}: ${enabled ? "нуух" : "харуулах"}`} title={enabled ? "Нуух" : "Харуулах"} onClick={onToggle}>
            {enabled ? <Eye /> : <EyeOff className="text-muted-foreground" />}
          </Button>
          {meta.multiple ? (
            <Button type="button" variant="ghost" size="icon" aria-label={`${title}: хасах`} title="Хасах" onClick={() => onRemove(title)} className="text-muted-foreground hover:text-danger">
              <Trash2 />
            </Button>
          ) : null}
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Гарчиг" htmlFor={`${id}-title`} error={errors.title}>
          <Input
            id={`${id}-title`}
            name="title"
            value={value.title}
            maxLength={80}
            placeholder={meta.defaultTitle || categories.find((c) => c.id === value.categoryId)?.name}
            onChange={(e) => set({ title: e.target.value })}
          />
        </Field>
        {byCategory ? (
          <Field label="Ангилал" htmlFor={`${id}-category`} error={errors.categoryId}>
            <Select
              id={`${id}-category`}
              value={value.categoryId}
              onValueChange={(categoryId) => set({ categoryId })}
              options={categories.map((c) => ({ value: c.id, label: categoryLabel(c) }))}
              placeholder="Ангилал сонгох"
              aria-invalid={!!errors.categoryId || undefined}
            />
          </Field>
        ) : null}
        {meta.defaultLimit ? (
          <Field label="Барааны тоо" htmlFor={`${id}-limit`} hint="Хамгийн ихдээ 24" error={errors.limit}>
            <Input
              id={`${id}-limit`}
              name="limit"
              type="number"
              inputMode="numeric"
              min={1}
              max={24}
              value={value.limit}
              aria-invalid={!!errors.limit || undefined}
              onChange={(e) => set({ limit: e.target.value })}
              className="tabular-nums"
            />
          </Field>
        ) : null}
      </div>
      {type === "featured" ? (
        <div className="flex items-start gap-3 rounded-md bg-secondary px-4 py-3 text-sm text-muted-foreground">
          <Star className="mt-0.5 size-4 shrink-0 text-rating" aria-hidden />
          <p>
            «Онцлох» гэж тэмдэглэсэн бараа энд өөрөө гарна. Тэмдгийг{" "}
            <Link href="/admin/products" className="text-foreground underline underline-offset-2">
              барааны жагсаалт
            </Link>
            ын мөрийн цэснээс шууд солино.
          </p>
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">{meta.description}.</p>
      )}
      {missing ? (
        <p className="flex items-center gap-1.5 text-sm text-warning">
          <CircleAlert className="size-4 shrink-0" aria-hidden />
          {missing}
        </p>
      ) : null}
    </SettingsCard>
  );
}

const categoryLabel = (c: HomeCategory) => (c.active ? c.name : `${c.name} (идэвхгүй)`);
