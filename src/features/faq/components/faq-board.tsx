"use client";

import { ChevronDown, ChevronUp, Eye, EyeOff, GripVertical, Pencil, Plus, Trash2 } from "lucide-react";
import { useOptimistic, useRef, useTransition } from "react";
import { toast } from "sonner";
import { Badge } from "@/features/admin/ui/badge";
import { Button } from "@/features/admin/ui/button";
import { Card } from "@/features/admin/ui/card";
import { useConfirm } from "@/features/admin/ui/confirm";
import { useDrawer } from "@/features/admin/ui/form-parts";
import { offline } from "@/features/admin/ui/offline";
import { useDragSort } from "@/features/admin/ui/use-drag-sort";
import { cn } from "@/lib/utils";
import { deleteFaqItem, reorderFaq, setFaqItemActive } from "../actions";
import type { FaqItemInput, FaqItemRow } from "../schema";
import { QuestionDrawer, removeQuestion } from "./question-drawer";

export type FaqRows = { category: string; items: FaqItemRow[] };

/** The questions of the help page, a card for each group, in the order the shop shows them. */
export function FaqBoard({ groups }: { groups: FaqRows[] }) {
  const [order, setOrder] = useOptimistic(groups);
  const [, start] = useTransition();
  const list = useRef<HTMLDivElement>(null);
  const editor = useDrawer<FaqItemInput>();
  const categories = groups.map((g) => g.category);

  function save(next: FaqRows[]) {
    start(async () => {
      setOrder(next);
      const r = await reorderFaq(next.flatMap((g) => g.items.map((f) => f.id))).catch(offline);
      if ("error" in r) toast.error(r.error);
    });
  }

  function moveGroup(i: number, step: -1 | 1) {
    const next = [...order];
    next.splice(i + step, 0, ...next.splice(i, 1));
    save(next);
    // The card changes place in the page, which takes the focus off its button; at either end that button rests.
    requestAnimationFrame(() => {
      const buttons = list.current?.children[i + step]?.querySelectorAll<HTMLButtonElement>("[data-move]");
      [...(buttons ?? [])].sort((a) => (Number(a.dataset.move) === step ? -1 : 1)).find((b) => !b.disabled)?.focus();
    });
  }

  return (
    <>
      <div ref={list} className="space-y-6">
        {order.map((g, i) => (
          <GroupCard
            key={g.category}
            group={g}
            first={i === 0}
            last={i === order.length - 1}
            categories={categories}
            onMove={(step) => moveGroup(i, step)}
            onSort={(items) => save(order.map((x) => (x.category === g.category ? { ...x, items } : x)))}
            onEdit={(f) => editor.show({ id: f.id, question: f.question, answerHtml: f.answer_html, category: f.category, isActive: f.is_active })}
          />
        ))}
      </div>
      {editor.item ? <QuestionDrawer key={editor.key} open={editor.open} initial={editor.item} categories={categories} onClose={editor.hide} /> : null}
    </>
  );
}

function GroupCard({
  group,
  first,
  last,
  categories,
  onMove,
  onSort,
  onEdit,
}: {
  group: FaqRows;
  first: boolean;
  last: boolean;
  categories: string[];
  onMove: (step: -1 | 1) => void;
  onSort: (items: FaqItemRow[]) => void;
  onEdit: (item: FaqItemRow) => void;
}) {
  const sort = useDragSort(group.items, (f) => f.id, onSort);
  const move = (step: -1 | 1, disabled: boolean) => (
    <Button variant="ghost" size="icon" data-move={step} disabled={disabled} aria-label={`${group.category}: ${step < 0 ? "дээш" : "доош"} зөөх`} onClick={() => onMove(step)}>
      {step < 0 ? <ChevronUp /> : <ChevronDown />}
    </Button>
  );
  return (
    <Card className="space-y-3 p-4 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <h2 className="wrap-anywhere text-lg font-semibold">
          {group.category} <span className="text-sm font-normal tabular-nums text-muted-foreground">{group.items.length}</span>
        </h2>
        <div className="-mr-2 flex shrink-0 items-center">
          {first && last ? null : (
            <>
              {move(-1, first)}
              {move(1, last)}
            </>
          )}
          <AddQuestion categories={categories} category={group.category} small />
        </div>
      </div>
      <p aria-live="polite" className="sr-only">
        {sort.said}
      </p>
      <ul className="space-y-2">
        {sort.items.map((f) => (
          <li key={f.id} data-sort-key={f.id} className={cn("flex items-center rounded-md bg-muted/40 text-sm transition-opacity", sort.dragging === f.id && "opacity-60")}>
            {group.items.length > 1 ? (
              <button
                type="button"
                {...sort.handleProps(f)}
                aria-label={`${f.question}: чирж, эсвэл сумаар байрыг нь солих`}
                className="flex h-11 w-9 shrink-0 cursor-grab touch-none items-center justify-center rounded-md text-muted-foreground hover:text-foreground active:cursor-grabbing"
              >
                <GripVertical className="size-4" aria-hidden />
              </button>
            ) : (
              <span className="w-3 shrink-0" />
            )}
            <Question item={f} onEdit={() => onEdit(f)} />
          </li>
        ))}
      </ul>
    </Card>
  );
}

function Question({ item: f, onEdit }: { item: FaqItemRow; onEdit: () => void }) {
  const [confirm, confirmDialog] = useConfirm();
  const [pending, start] = useTransition();

  const run = (work: () => Promise<{ ok: true } | { error: string }>, done: string) =>
    start(async () => {
      const r = await work().catch(offline);
      if ("error" in r) toast.error(r.error);
      else toast.success(done);
    });

  return (
    <>
      {confirmDialog}
      <button type="button" onClick={onEdit} className="group flex min-w-0 flex-1 items-center gap-2 self-stretch rounded-md py-2 text-left">
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1 font-medium">
            <span className="wrap-anywhere">{f.question}</span>
            {f.is_active ? null : <Badge>Нуугдсан</Badge>}
          </span>
          <span className="line-clamp-1 text-xs text-muted-foreground">{preview(f.answer_html)}</span>
        </span>
        <span className="flex size-9 shrink-0 items-center justify-center text-muted-foreground transition-colors group-hover:text-foreground">
          <Pencil className="size-4" aria-hidden />
          <span className="sr-only">Засах</span>
        </span>
      </button>
      {/* On a phone both are in the question's own form. */}
      <span className="flex shrink-0 items-center pr-1 text-muted-foreground max-sm:hidden">
        <Button
          variant="ghost"
          size="icon"
          className="size-9"
          disabled={pending}
          aria-label={`${f.question}: ${f.is_active ? "нуух" : "харуулах"}`}
          title={f.is_active ? "Нуух" : "Харуулах"}
          onClick={() => run(() => setFaqItemActive(f.id, !f.is_active), f.is_active ? "Тусламжийн хуудаснаас нуулаа." : "Тусламжийн хуудсанд гаргалаа.")}
        >
          {f.is_active ? <Eye /> : <EyeOff className="opacity-60" />}
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="size-9 hover:text-danger"
          disabled={pending}
          aria-label={`${f.question}: устгах`}
          title="Устгах"
          onClick={async () => {
            if (await confirm(removeQuestion(f.question))) run(() => deleteFaqItem(f.id), "Асуултыг устгалаа.");
          }}
        >
          <Trash2 />
        </Button>
      </span>
    </>
  );
}

/** The button, and the form it opens. `small`: a plus on a group's card, for a question of that group. */
export function AddQuestion({ categories, category, small }: { categories: string[]; category: string; small?: boolean }) {
  const drawer = useDrawer<FaqItemInput>();
  const add = () => drawer.show({ question: "", answerHtml: "", category, isActive: true });
  return (
    <>
      {small ? (
        <Button variant="ghost" size="icon" aria-label={`${category}: асуулт нэмэх`} title="Асуулт нэмэх" onClick={add}>
          <Plus />
        </Button>
      ) : (
        <Button size="sm" onClick={add}>
          <Plus />
          Асуулт нэмэх
        </Button>
      )}
      {drawer.item ? <QuestionDrawer key={drawer.key} open={drawer.open} initial={drawer.item} categories={categories} onClose={drawer.hide} /> : null}
    </>
  );
}

const ENTITY: Record<string, string> = { "&nbsp;": " ", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&amp;": "&" };

/** The first words of an answer, without its formatting. */
const preview = (html: string) =>
  html
    .replace(/<[^>]+>/g, " ")
    .replace(/&(nbsp|lt|gt|quot|amp);/g, (e) => ENTITY[e])
    .trim()
    .slice(0, 160);
