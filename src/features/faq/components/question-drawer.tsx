"use client";

import { Trash2 } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/features/admin/ui/button";
import { useConfirm } from "@/features/admin/ui/confirm";
import { FormDrawer, focusInvalid } from "@/features/admin/ui/form-parts";
import { Field, Input } from "@/features/admin/ui/input";
import { CheckRow } from "@/features/admin/ui/multi-check";
import { offline, unsure } from "@/features/admin/ui/offline";
import { RichTextField } from "@/features/admin/ui/rich-text-field";
import { Select } from "@/features/admin/ui/select";
import { deleteFaqItem, saveFaqItem } from "../actions";
import { faqItemSchema, type FaqItemInput } from "../schema";

/** The choice «Шинэ бүлэг». No group can be called that: names have no spaces around them. */
const NEW_GROUP = " ";

export const removeQuestion = (question: string) => ({
  title: "Энэ асуултыг устгах уу?",
  description: `«${question}» тусламжийн хуудаснаас алга болно. Сэргээх боломжгүй.`,
  confirmLabel: "Устгах",
  destructive: true,
});

/** One question and its answer, new or not. */
export function QuestionDrawer({ open, initial, categories, onClose }: { open: boolean; initial: FaqItemInput; categories: string[]; onClose: () => void }) {
  const [confirm, confirmDialog] = useConfirm();
  const [v, setV] = useState(initial);
  const [newGroup, setNewGroup] = useState(!categories.length);
  const [errors, setErrors] = useState<Partial<Record<keyof FaqItemInput, string>>>({});
  const [uploading, setUploading] = useState(false);
  const [saving, startSaving] = useTransition();
  const [removing, startRemoving] = useTransition();

  const set = <K extends keyof FaqItemInput>(k: K, value: FaqItemInput[K]) => {
    setV((p) => ({ ...p, [k]: value }));
    setErrors((e) => ({ ...e, [k]: undefined }));
  };

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (uploading || saving) return;
    const parsed = faqItemSchema.safeParse(v);
    if (!parsed.success) {
      const next: typeof errors = {};
      for (const issue of parsed.error.issues) next[issue.path[0] as keyof FaqItemInput] ??= issue.message;
      setErrors(next);
      return focusInvalid("#faq-form");
    }
    startSaving(async () => {
      const r = await saveFaqItem(parsed.data).catch(v.id ? offline : unsure);
      if ("error" in r) return void toast.error(r.error);
      toast.success(v.id ? "Асуулт хадгалагдлаа." : "Асуулт нэмэгдлээ.");
      onClose();
    });
  }

  async function remove(id: string) {
    if (!(await confirm(removeQuestion(initial.question)))) return;
    startRemoving(async () => {
      const r = await deleteFaqItem(id).catch(offline);
      if ("error" in r) return void toast.error(r.error);
      toast.success("Асуултыг устгалаа.");
      onClose();
    });
  }

  return (
    <FormDrawer
      open={open}
      dirty={JSON.stringify(v) !== JSON.stringify(initial)}
      onClose={onClose}
      title={v.id ? "Асуулт засах" : "Асуулт нэмэх"}
      footer={
        <Button type="submit" form="faq-form" loading={saving} disabled={uploading || removing}>
          Хадгалах
        </Button>
      }
    >
      {confirmDialog}
      <form id="faq-form" onSubmit={submit} className="space-y-5" noValidate>
        <Field label="Бүлэг" htmlFor={newGroup && !categories.length ? "faq-group" : "faq-category"} hint="Нэг бүлгийн асуултууд тусламжийн хуудсанд хамт гарна." error={errors.category}>
          {categories.length ? (
            <Select
              id="faq-category"
              value={newGroup ? NEW_GROUP : v.category}
              onValueChange={(c) => {
                setNewGroup(c === NEW_GROUP);
                set("category", c === NEW_GROUP ? "" : c);
              }}
              nextField="faq-group"
              options={[...categories.map((c) => ({ value: c, label: c })), { value: NEW_GROUP, label: "+ Шинэ бүлэг" }]}
            />
          ) : null}
          {newGroup ? (
            <Input
              id="faq-group"
              aria-label="Шинэ бүлгийн нэр"
              value={v.category}
              maxLength={60}
              placeholder="Бүлгийн нэр. Жишээ: Хүргэлт"
              aria-invalid={!!errors.category || undefined}
              aria-describedby={errors.category ? "faq-category-error" : undefined}
              onChange={(e) => set("category", e.target.value)}
            />
          ) : null}
        </Field>
        <Field label="Асуулт" htmlFor="faq-question" error={errors.question}>
          <Input
            id="faq-question"
            value={v.question}
            maxLength={300}
            placeholder="Жишээ: Захиалга хэд хоногт ирэх вэ?"
            aria-invalid={!!errors.question || undefined}
            aria-describedby={errors.question ? "faq-question-error" : undefined}
            onChange={(e) => set("question", e.target.value)}
          />
        </Field>
        <RichTextField id="faq-answer" label="Хариулт" value={v.answerHtml} onChange={(html) => set("answerHtml", html)} onBusyChange={setUploading} placeholder="Хариултаа энд бичнэ…" error={errors.answerHtml} />
        <CheckRow label="Тусламжийн хуудсанд харуулах" hint="Авбал зөвхөн энд харагдана." checked={v.isActive} onChange={(e) => set("isActive", e.target.checked)} />
      </form>
      {v.id ? (
        <Button type="button" variant="ghost" className="-ml-3 mt-4 px-3 text-danger" loading={removing} disabled={saving} onClick={() => void remove(v.id!)}>
          <Trash2 />
          Асуултыг устгах
        </Button>
      ) : null}
    </FormDrawer>
  );
}
