"use client";

import { FileText, Paperclip, Plus, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/features/admin/ui/button";
import { DatePicker } from "@/features/admin/ui/date-picker";
import { FormDrawer, focusInvalid, useDrawer } from "@/features/admin/ui/form-parts";
import { Field, FieldError, Input, Textarea } from "@/features/admin/ui/input";
import { CheckRow } from "@/features/admin/ui/multi-check";
import { offline, unsure } from "@/features/admin/ui/offline";
import { Select } from "@/features/admin/ui/select";
import { createClient } from "@/lib/supabase/client";
import { discardReceipt, saveCost } from "./actions";
import type { CostRow } from "./queries";
import { MAX_RECEIPT_BYTES, PAYMENT_METHODS, PAYMENT_METHOD_LABEL, RECEIPT_BUCKET, RECEIPT_TYPES, costSchema, type CostInput, type PaymentMethod } from "./schemas";

export type CostCategoryOption = { id: string; name: string; isActive: boolean };

/** The amount is kept as typed. */
type FormState = Omit<CostInput, "amount"> & { amount: string };

function toState(cost: CostRow | null, today: string, categories: CostCategoryOption[]): FormState {
  return {
    id: cost?.id,
    date: cost?.date ?? today,
    categoryId: cost?.categoryId ?? categories.find((c) => c.isActive)?.id ?? "",
    amount: cost ? String(cost.amount) : "",
    description: cost?.description ?? "",
    vendor: cost?.vendor ?? "",
    paymentMethod: cost?.paymentMethod ?? "transfer",
    isRecurring: cost?.isRecurring ?? false,
    receiptPath: cost?.receiptPath ?? "",
  };
}

export function NewCostButton({ categories, today }: { categories: CostCategoryOption[]; today: string }) {
  const drawer = useDrawer<CostRow>();
  return (
    <>
      <Button size="sm" onClick={() => drawer.show()}>
        <Plus aria-hidden /> Зардал нэмэх
      </Button>
      {drawer.key ? <CostDrawer key={drawer.key} open={drawer.open} cost={null} categories={categories} today={today} onClose={drawer.hide} /> : null}
    </>
  );
}

export function CostDrawer({
  open,
  cost,
  categories,
  today,
  onClose,
}: {
  open: boolean;
  cost: CostRow | null;
  categories: CostCategoryOption[];
  today: string;
  onClose: () => void;
}) {
  const router = useRouter();
  const [initial] = useState(() => toState(cost, today, categories));
  const [v, setV] = useState(initial);
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({});
  const [uploading, setUploading] = useState(false);
  const [pending, start] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);

  const set = <K extends keyof FormState>(k: K, value: FormState[K]) => {
    setV((s) => ({ ...s, [k]: value }));
    setErrors((e) => ({ ...e, [k]: undefined }));
  };

  /** Removes a file uploaded in this form that no cost holds. */
  const dropUnsaved = (path: string) => {
    if (path && path !== initial.receiptPath) void discardReceipt(path);
  };

  async function upload(file: File) {
    const ext = RECEIPT_TYPES[file.type];
    if (!ext) return void toast.error("JPG, PNG, WebP эсвэл PDF файл оруулна уу.");
    if (file.size > MAX_RECEIPT_BYTES) return void toast.error("Файл 10MB-аас ихгүй байна.");
    setUploading(true);
    try {
      const path = `receipts/${new Date().getFullYear()}/${crypto.randomUUID()}.${ext}`;
      const { error } = await createClient().storage.from(RECEIPT_BUCKET).upload(path, file, { contentType: file.type });
      if (error) throw error;
      dropUnsaved(v.receiptPath);
      set("receiptPath", path);
    } catch (e) {
      console.error(e);
      toast.error("Баримт хуулахад алдаа гарлаа.");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = costSchema.safeParse({ ...v, amount: v.amount === "" ? Number.NaN : Number(v.amount) });
    if (!parsed.success) {
      const next: typeof errors = {};
      for (const issue of parsed.error.issues) next[issue.path[0] as keyof FormState] ??= issue.message;
      setErrors(next);
      return focusInvalid("#cost-form");
    }
    start(async () => {
      const r = await saveCost(parsed.data).catch(cost ? offline : unsure);
      if ("error" in r) return void toast.error(r.error);
      toast.success(cost ? "Зардал хадгалагдлаа." : "Зардал нэмэгдлээ.");
      onClose();
      router.refresh();
    });
  }

  return (
    <FormDrawer
      open={open}
      dirty={JSON.stringify(v) !== JSON.stringify(initial)}
      onClose={() => {
        dropUnsaved(v.receiptPath);
        onClose();
      }}
      title={cost ? "Зардал засах" : "Зардал нэмэх"}
      description="Энэ өдрийн зардал болж ашгийн тооцоонд орно."
      footer={
        <Button type="submit" form="cost-form" loading={pending} disabled={uploading}>
          Хадгалах
        </Button>
      }
    >
      <form id="cost-form" onSubmit={submit} className="space-y-4" noValidate>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Огноо" htmlFor="cost-date" error={errors.date}>
            <DatePicker id="cost-date" value={v.date} onChange={(d) => set("date", d)} max={today} aria-invalid={!!errors.date} />
          </Field>
          <Field label="Дүн (₮)" htmlFor="cost-amount" error={errors.amount}>
            <Input
              id="cost-amount"
              inputMode="numeric"
              className="tabular-nums"
              placeholder="150000"
              value={v.amount}
              onChange={(e) => set("amount", e.target.value.replace(/\D/g, ""))}
              aria-invalid={!!errors.amount}
            />
          </Field>
        </div>
        <Field label="Ангилал" htmlFor="cost-category" error={errors.categoryId}>
          <Select
            id="cost-category"
            value={v.categoryId}
            onValueChange={(id) => set("categoryId", id)}
            aria-invalid={!!errors.categoryId}
            options={categories.filter((c) => c.isActive || c.id === v.categoryId).map((c) => ({ value: c.id, label: c.isActive ? c.name : `${c.name} (идэвхгүй)` }))}
          />
        </Field>
        <Field label="Тайлбар" htmlFor="cost-description" error={errors.description}>
          <Textarea
            id="cost-description"
            rows={3}
            maxLength={500}
            placeholder="Жишээ: 2мм ган хуудас, 10 ширхэг"
            value={v.description}
            onChange={(e) => set("description", e.target.value)}
          />
        </Field>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Хэнд төлсөн" htmlFor="cost-vendor" error={errors.vendor}>
            <Input id="cost-vendor" maxLength={120} value={v.vendor} onChange={(e) => set("vendor", e.target.value)} />
          </Field>
          <Field label="Төлбөрийн хэлбэр" htmlFor="cost-method" error={errors.paymentMethod}>
            <Select
              id="cost-method"
              value={v.paymentMethod}
              onValueChange={(m) => set("paymentMethod", m as PaymentMethod)}
              options={PAYMENT_METHODS.map((m) => ({ value: m, label: PAYMENT_METHOD_LABEL[m] }))}
            />
          </Field>
        </div>
        <CheckRow label="Сар бүр давтагддаг" hint="Түрээс, цалин гэх мэт. Зөвхөн тэмдэглэгээ, дараа сард нь дахин бүртгэнэ." checked={v.isRecurring} onChange={(e) => set("isRecurring", e.target.checked)} />

        <div className="space-y-2">
          <p className="text-sm font-medium leading-none">Баримт</p>
          <div className="flex flex-wrap items-center gap-2">
            <input ref={fileRef} type="file" accept={Object.keys(RECEIPT_TYPES).join(",")} hidden aria-label="Баримтын файл" onChange={(e) => e.target.files?.[0] && void upload(e.target.files[0])} />
            <Button type="button" variant="secondary" size="sm" loading={uploading} onClick={() => fileRef.current?.click()}>
              <Paperclip aria-hidden /> {v.receiptPath ? "Баримт солих" : "Баримт хавсаргах"}
            </Button>
            {v.receiptPath ? (
              <>
                {cost && v.receiptPath === initial.receiptPath ? (
                  <Button asChild variant="ghost" size="sm">
                    <a href={`/api/admin/costs/receipt/${cost.id}`} target="_blank" rel="noreferrer">
                      <FileText aria-hidden /> Харах
                    </a>
                  </Button>
                ) : (
                  <span className="text-sm text-success">Баримт хавсаргалаа</span>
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
                  <X aria-hidden /> Хасах
                </Button>
              </>
            ) : null}
          </div>
          <p className="text-xs text-muted-foreground">JPG, PNG, WebP, PDF · 10MB хүртэл. Зөвхөн ажилтнууд харна.</p>
          <FieldError>{errors.receiptPath}</FieldError>
        </div>
      </form>
    </FormDrawer>
  );
}
