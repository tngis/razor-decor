"use client";

import { FileText, Paperclip, Pencil, Plus, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { createClient } from "@/lib/supabase/client";
import { discardReceipt, saveCost } from "./actions";
import {
  MAX_RECEIPT_BYTES,
  PAYMENT_METHODS,
  PAYMENT_METHOD_LABEL,
  RECEIPT_BUCKET,
  RECEIPT_TYPES,
  costSchema,
  type CostInput,
  type PaymentMethod,
} from "./schemas";

type Category = { id: string; name: string; isActive: boolean };

/** Form state: amount is kept as the raw input text. */
type FormState = Omit<CostInput, "amount"> & { amount: string };

export type CostFormInitial = Partial<Omit<CostInput, "amount">> & { amount?: number };

function toState(initial: CostFormInitial, defaultDate: string, categories: Category[]): FormState {
  return {
    id: initial.id,
    date: initial.date ?? defaultDate,
    categoryId: initial.categoryId ?? categories.find((c) => c.isActive)?.id ?? "",
    amount: initial.amount ? String(initial.amount) : "",
    description: initial.description ?? "",
    vendor: initial.vendor ?? "",
    paymentMethod: initial.paymentMethod ?? "transfer",
    isRecurring: initial.isRecurring ?? false,
    receiptPath: initial.receiptPath ?? "",
  };
}

/** Button that opens the add/edit cost sheet. */
export function CostEditor({
  initial = {},
  categories,
  defaultDate,
}: {
  initial?: CostFormInitial;
  categories: Category[];
  defaultDate: string;
}) {
  const [open, setOpen] = useState(false);
  const editing = Boolean(initial.id);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        {editing ? (
          <Button variant="ghost" size="sm" aria-label="Засах" title="Засах">
            <Pencil />
          </Button>
        ) : (
          <Button size="sm">
            <Plus /> Зардал нэмэх
          </Button>
        )}
      </SheetTrigger>
      <SheetContent title={editing ? "Зардал засах" : "Шинэ зардал"}>
        {open ? (
          <CostForm initial={initial} categories={categories} defaultDate={defaultDate} onDone={() => setOpen(false)} />
        ) : null}
      </SheetContent>
    </Sheet>
  );
}

function CostForm({
  initial,
  categories,
  defaultDate,
  onDone,
}: {
  initial: CostFormInitial;
  categories: Category[];
  defaultDate: string;
  onDone: () => void;
}) {
  const router = useRouter();
  const [v, setV] = useState<FormState>(() => toState(initial, defaultDate, categories));
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({});
  const [uploading, setUploading] = useState(false);
  const [pending, start] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);
  const savedReceipt = initial.receiptPath ?? "";

  const set = <K extends keyof FormState>(k: K, value: FormState[K]) => {
    setV((p) => ({ ...p, [k]: value }));
    setErrors((e) => ({ ...e, [k]: undefined }));
  };

  /** Remove an upload from this session that is not the saved receipt. */
  const dropUnsaved = (path: string) => {
    if (path && path !== savedReceipt) void discardReceipt(path);
  };

  async function onFile(file: File) {
    const ext = RECEIPT_TYPES[file.type];
    if (!ext) return void toast.error("JPG, PNG, WEBP эсвэл PDF файл оруулна уу");
    if (file.size > MAX_RECEIPT_BYTES) return void toast.error("Файл 10MB-аас ихгүй байна");
    setUploading(true);
    try {
      const path = `receipts/${new Date().getFullYear()}/${crypto.randomUUID()}.${ext}`;
      const { error } = await createClient().storage.from(RECEIPT_BUCKET).upload(path, file, { contentType: file.type });
      if (error) throw error;
      dropUnsaved(v.receiptPath);
      set("receiptPath", path);
    } catch (e) {
      console.error(e);
      toast.error("Баримт хуулахад алдаа гарлаа");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const amount = v.amount.trim() === "" ? Number.NaN : Number(v.amount.replace(/[\s,]/g, ""));
    const parsed = costSchema.safeParse({ ...v, amount });
    if (!parsed.success) {
      const next: typeof errors = {};
      for (const issue of parsed.error.issues) {
        const k = issue.path[0] as keyof FormState;
        next[k] ??= issue.message;
      }
      setErrors(next);
      return;
    }
    start(async () => {
      const r = await saveCost(parsed.data);
      if ("error" in r) return void toast.error(r.error);
      toast.success("Хадгаллаа");
      onDone();
      router.refresh();
    });
  }

  function cancel() {
    dropUnsaved(v.receiptPath);
    onDone();
  }

  const options = categories.filter((c) => c.isActive || c.id === v.categoryId);

  return (
    <form onSubmit={submit} className="flex flex-col gap-4 p-5" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Огноо" htmlFor="cost-date" error={errors.date}>
          <Input id="cost-date" type="date" value={v.date} onChange={(e) => set("date", e.target.value)} max={defaultDate} required aria-invalid={!!errors.date} />
        </Field>
        <Field label="Дүн (₮)" htmlFor="cost-amount" error={errors.amount}>
          <Input
            id="cost-amount"
            inputMode="numeric"
            value={v.amount}
            onChange={(e) => set("amount", e.target.value.replace(/[^\d]/g, ""))}
            placeholder="150000"
            required
            aria-invalid={!!errors.amount}
          />
        </Field>
      </div>
      <Field label="Ангилал" htmlFor="cost-category" error={errors.categoryId}>
        <Select id="cost-category" value={v.categoryId} onChange={(e) => set("categoryId", e.target.value)} required aria-invalid={!!errors.categoryId}>
          <option value="" disabled>
            Сонгох…
          </option>
          {options.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
              {c.isActive ? "" : " (идэвхгүй)"}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Тайлбар" htmlFor="cost-description" error={errors.description}>
        <Textarea
          id="cost-description"
          value={v.description}
          onChange={(e) => set("description", e.target.value)}
          maxLength={500}
          rows={3}
          placeholder="Жишээ: 2мм ган хуудас 10ш"
        />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Нийлүүлэгч / хүлээн авагч" htmlFor="cost-vendor" error={errors.vendor}>
          <Input id="cost-vendor" value={v.vendor} onChange={(e) => set("vendor", e.target.value)} maxLength={120} />
        </Field>
        <Field label="Төлбөрийн хэлбэр" htmlFor="cost-method" error={errors.paymentMethod}>
          <Select id="cost-method" value={v.paymentMethod} onChange={(e) => set("paymentMethod", e.target.value as PaymentMethod)}>
            {PAYMENT_METHODS.map((m) => (
              <option key={m} value={m}>
                {PAYMENT_METHOD_LABEL[m]}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={v.isRecurring} onChange={(e) => set("isRecurring", e.target.checked)} className="size-4" />
        Сар бүр давтагддаг зардал (түрээс, цалин гэх мэт)
      </label>

      <div className="flex flex-col gap-1.5">
        <span className="text-sm font-semibold">Баримт</span>
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileRef}
            type="file"
            accept={Object.keys(RECEIPT_TYPES).join(",")}
            className="sr-only"
            id="cost-receipt"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void onFile(f);
            }}
          />
          <Button type="button" variant="outline" size="sm" disabled={uploading} onClick={() => fileRef.current?.click()}>
            <Paperclip /> {uploading ? "Хуулж байна…" : v.receiptPath ? "Баримт солих" : "Баримт хавсаргах"}
          </Button>
          {v.receiptPath ? (
            <>
              {v.receiptPath === savedReceipt && initial.id ? (
                <a href={`/api/admin/costs/receipt/${initial.id}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm underline">
                  <FileText className="size-4" /> Харах
                </a>
              ) : (
                <span className="text-sm text-muted-foreground">Шинэ баримт хавсаргасан</span>
              )}
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  dropUnsaved(v.receiptPath);
                  set("receiptPath", "");
                }}
              >
                <X /> Хасах
              </Button>
            </>
          ) : null}
        </div>
        <p className="text-[13px] text-muted-foreground">JPG, PNG, WEBP, PDF · 10MB хүртэл. Зөвхөн ажилтнууд харна.</p>
        {errors.receiptPath ? <p className="text-sm text-danger">{errors.receiptPath}</p> : null}
      </div>

      <div className="flex gap-2 pt-2">
        <Button type="submit" disabled={pending || uploading}>
          {pending ? "Хадгалж байна…" : "Хадгалах"}
        </Button>
        <Button type="button" variant="ghost" onClick={cancel} disabled={pending}>
          Болих
        </Button>
      </div>
    </form>
  );
}
