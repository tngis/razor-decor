"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { HtmlEditor } from "@/features/blog/components/html-editor";
import { deleteFaqItem, saveFaqItem } from "../actions";
import { faqItemSchema, type FaqItemInput } from "../schema";

export function FaqForm({ initial, categories }: { initial: FaqItemInput; categories: string[] }) {
  const router = useRouter();
  const [v, setV] = useState<FaqItemInput>(initial);
  const [errors, setErrors] = useState<Partial<Record<keyof FaqItemInput, string>>>({});
  const [pending, start] = useTransition();

  const set = <K extends keyof FaqItemInput>(k: K, value: FaqItemInput[K]) => {
    setV((p) => ({ ...p, [k]: value }));
    setErrors((e) => ({ ...e, [k]: undefined }));
  };

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = faqItemSchema.safeParse(v);
    if (!parsed.success) {
      const next: typeof errors = {};
      for (const issue of parsed.error.issues) next[issue.path[0] as keyof FaqItemInput] ??= issue.message;
      setErrors(next);
      return;
    }
    start(async () => {
      const r = await saveFaqItem(parsed.data);
      if ("error" in r) return void toast.error(r.error);
      toast.success("Хадгаллаа");
      router.push("/admin/faq");
    });
  }

  function remove() {
    if (!v.id || !confirm("Энэ асуултыг устгах уу?")) return;
    const id = v.id;
    start(async () => {
      const r = await deleteFaqItem(id);
      if ("error" in r) return void toast.error(r.error);
      toast.success("Устгалаа");
      router.push("/admin/faq");
    });
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      <Field label="Асуулт" htmlFor="question" error={errors.question}>
        <Input id="question" value={v.question} onChange={(e) => set("question", e.target.value)} maxLength={300} aria-invalid={!!errors.question} required />
      </Field>
      <Field label="Бүлэг" htmlFor="category" hint="Ижил бүлгийн асуултууд тусламжийн хуудсанд хамт харагдана." error={errors.category}>
        <Input id="category" value={v.category} onChange={(e) => set("category", e.target.value)} maxLength={60} list="faq-categories" aria-invalid={!!errors.category} />
        <datalist id="faq-categories">
          {categories.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
      </Field>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="answer" className="text-sm font-semibold">Хариулт</label>
        <HtmlEditor id="answer" value={v.answerHtml} onChange={(s) => set("answerHtml", s)} rows={8} invalid={!!errors.answerHtml} />
        {errors.answerHtml ? <p className="text-sm text-danger">{errors.answerHtml}</p> : null}
      </div>
      <label className="flex items-center gap-3 text-[15px]">
        <input type="checkbox" checked={v.isActive} onChange={(e) => set("isActive", e.target.checked)} className="size-5 accent-foreground" />
        Идэвхтэй (тусламжийн хуудсанд харуулах)
      </label>
      <div className="flex flex-wrap gap-3 pt-2">
        <Button type="submit" disabled={pending}>{pending ? "Хадгалж байна…" : "Хадгалах"}</Button>
        <Button type="button" variant="secondary" onClick={() => router.push("/admin/faq")}>Болих</Button>
        {v.id ? (
          <Button type="button" variant="ghost" className="ml-auto text-danger" disabled={pending} onClick={remove}>
            Устгах
          </Button>
        ) : null}
      </div>
    </form>
  );
}
