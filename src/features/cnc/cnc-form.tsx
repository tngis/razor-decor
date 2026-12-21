"use client";

import { CheckCircle2, FileUp, Loader2, X } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, FieldError, Input, Select, Textarea } from "@/components/ui/input";
import { PhoneVerify } from "@/features/auth/phone-verify";
import { UPLOAD_RULES, validateUpload } from "@/features/uploads/rules";
import { uploadFile, type UploadedFile } from "@/features/uploads/upload";
import { cn } from "@/lib/utils";
import { CNC_MATERIALS, cncSchema } from "./schema";

type FileState = UploadedFile & { status: "uploading" | "done" | "error"; key: string };

export function CncForm({ profile }: { profile: { name: string; phone: string } | null }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<FileState[]>([]);
  const [descriptionOnly, setDescriptionOnly] = useState(false);
  const [phone, setPhone] = useState(profile?.phone ?? "");
  const [phoneToken, setPhoneToken] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ number: string; id: string; accessToken: string } | null>(null);

  async function addFiles(list: FileList | null) {
    for (const file of Array.from(list ?? [])) {
      const problem = validateUpload("cnc_drawing", file);
      if (problem) {
        toast.error(`${file.name}: ${problem}`);
        continue;
      }
      const key = `${file.name}-${file.size}-${Date.now()}`;
      setFiles((f) => [...f, { key, path: "", name: file.name, size: file.size, type: file.type, status: "uploading" }]);
      try {
        const up = await uploadFile("cnc_drawing", file);
        setFiles((f) => f.map((x) => (x.key === key ? { ...x, ...up, status: "done" } : x)));
      } catch (e) {
        toast.error((e as Error).message);
        setFiles((f) => f.map((x) => (x.key === key ? { ...x, status: "error" } : x)));
      }
    }
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    if (files.some((f) => f.status === "uploading")) return toast.error("Файл хуулагдаж дуусаагүй байна");
    const payload = {
      files: files.filter((f) => f.status === "done").map(({ path, name, size, type }) => ({ path, name, size, type })),
      descriptionOnly,
      material: fd.get("material"),
      thicknessMm: fd.get("thicknessMm"),
      widthMm: fd.get("widthMm"),
      heightMm: fd.get("heightMm"),
      quantity: fd.get("quantity"),
      neededBy: fd.get("neededBy"),
      description: fd.get("description"),
      customerName: fd.get("customerName"),
      phone,
      phoneToken: phoneToken ?? undefined,
    };
    const parsed = cncSchema.safeParse(payload);
    if (!parsed.success) {
      setErrors(Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message])));
      toast.error("Талбаруудаа шалгана уу");
      return;
    }
    if (!profile && !phoneToken) return setErrors({ phone: "Утасны дугаараа баталгаажуулна уу" });
    setErrors({});
    setBusy(true);
    try {
      const res = await fetch("/api/cnc", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error);
      setDone(body);
      window.scrollTo({ top: 0 });
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div className="mx-auto flex max-w-xl flex-col items-center gap-5 py-6 text-center">
        <CheckCircle2 className="size-16" strokeWidth={1.5} aria-hidden />
        <h2 className="text-[34px] font-bold">Хүсэлт илгээгдлээ</h2>
        <p className="text-muted-foreground">
          Хүсэлтийн дугаар <strong className="text-foreground">{done.number}</strong>. 1 ажлын өдөрт үнийн санал SMS-ээр ирнэ.
        </p>
        <ol className="w-full list-decimal space-y-1 rounded bg-muted p-5 pl-10 text-left text-[15px]">
          <li>Үйлдвэр таны зургийг шалгаж үнэ, хугацааг тооцно.</li>
          <li>Санал SMS болон “Миний захиалгууд”-д ирнэ.</li>
          <li>Зөвшөөрч QPay-ээр төлсний дараа үйлдвэрлэлд орно.</li>
        </ol>
        <Button asChild size="lg">
          <Link href={`/account/cnc/${done.id}?t=${done.accessToken}`}>Хүсэлтээ харах</Link>
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="grid gap-10 lg:grid-cols-[1fr_360px]" noValidate>
      <div className="flex flex-col gap-8">
        <section className="flex flex-col gap-3">
          <h2 className="text-2xl font-semibold">1. Зураг, файл</h2>
          <button
            type="button"
            disabled={descriptionOnly}
            onClick={() => fileRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              addFiles(e.dataTransfer.files);
            }}
            className="flex min-h-36 flex-col items-center justify-center gap-2 rounded border-2 border-dashed border-border-strong p-6 text-center hover:border-foreground disabled:opacity-40"
          >
            <FileUp className="size-7" aria-hidden />
            <span className="font-semibold">Файл чирж оруулах эсвэл сонгох</span>
            <span className="text-sm text-muted-foreground">{UPLOAD_RULES.cnc_drawing.label}. Гар зургийн фото ч болно.</span>
          </button>
          <input ref={fileRef} type="file" multiple className="sr-only" tabIndex={-1} accept=".dxf,.dwg,.svg,.pdf,.jpg,.jpeg,.png,.heic" onChange={(e) => addFiles(e.target.files)} />
          {files.length ? (
            <ul className="flex flex-col gap-2">
              {files.map((f) => (
                <li key={f.key} className={cn("flex items-center gap-3 rounded bg-muted px-3 py-2 text-sm", f.status === "error" && "text-danger")}>
                  {f.status === "uploading" ? <Loader2 className="size-4 animate-spin" aria-label="Хуулж байна" /> : null}
                  <span className="min-w-0 flex-1 truncate">{f.name}</span>
                  <span className="text-muted-foreground">{(f.size / 1024 / 1024).toFixed(1)} MB</span>
                  <button type="button" aria-label={`${f.name} устгах`} onClick={() => setFiles((x) => x.filter((y) => y.key !== f.key))} className="flex size-9 items-center justify-center rounded hover:bg-background">
                    <X className="size-4" />
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          <label className="flex min-h-11 items-center gap-3 text-[15px]">
            <input type="checkbox" checked={descriptionOnly} onChange={(e) => setDescriptionOnly(e.target.checked)} className="size-5 accent-foreground" />
            Файлгүй, зөвхөн тайлбараар
          </label>
          <FieldError>{errors.files}</FieldError>
        </section>

        <section className="flex flex-col gap-5">
          <h2 className="text-2xl font-semibold">2. Үзүүлэлт</h2>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Материал" htmlFor="material" error={errors.material}>
              <Select id="material" name="material" defaultValue="">
                <option value="" disabled>Сонгох</option>
                {CNC_MATERIALS.map((m) => <option key={m}>{m}</option>)}
              </Select>
            </Field>
            <Field label="Зузаан (мм)" htmlFor="thicknessMm" error={errors.thicknessMm}>
              <Input id="thicknessMm" name="thicknessMm" inputMode="decimal" placeholder="2" />
            </Field>
            <Field label="Өргөн (мм)" htmlFor="widthMm" error={errors.widthMm}>
              <Input id="widthMm" name="widthMm" inputMode="numeric" />
            </Field>
            <Field label="Өндөр (мм)" htmlFor="heightMm" error={errors.heightMm}>
              <Input id="heightMm" name="heightMm" inputMode="numeric" />
            </Field>
            <Field label="Ширхэг" htmlFor="quantity" error={errors.quantity}>
              <Input id="quantity" name="quantity" inputMode="numeric" defaultValue={1} />
            </Field>
            <Field label="Хэрэгтэй огноо" htmlFor="neededBy" error={errors.neededBy}>
              <Input id="neededBy" name="neededBy" type="date" min={new Date().toISOString().slice(0, 10)} />
            </Field>
          </div>
          <Field label="Тайлбар" htmlFor="description" hint="Хэрэглээ, өнгө будаг, суурилуулах арга г.м." error={errors.description}>
            <Textarea id="description" name="description" rows={4} maxLength={2000} />
          </Field>
        </section>

        <section className="flex max-w-xl flex-col gap-5">
          <h2 className="text-2xl font-semibold">3. Холбоо барих</h2>
          <Field label="Нэр" htmlFor="customerName" error={errors.customerName}>
            <Input id="customerName" name="customerName" autoComplete="name" defaultValue={profile?.name} />
          </Field>
          {profile ? (
            <Field label="Утас" htmlFor="phone"><Input id="phone" value={phone} readOnly className="bg-muted" /></Field>
          ) : (
            <PhoneVerify purpose="cnc" phone={phone} onPhoneChange={(p) => { setPhone(p); setPhoneToken(null); }} token={phoneToken} onVerified={(p, t) => { setPhone(p); setPhoneToken(t); }} />
          )}
          <FieldError>{errors.phone}</FieldError>
        </section>
        <Button type="submit" size="lg" className="max-w-xl" disabled={busy}>
          {busy ? "Илгээж байна…" : "Үнийн санал авах"}
        </Button>
      </div>
      <aside className="flex h-fit flex-col gap-4 rounded bg-muted p-6 lg:sticky lg:top-[calc(var(--header-offset)+1.5rem)] lg:transition-[top] lg:duration-300">
        <h2 className="text-xl font-semibold">Хэрхэн ажилладаг вэ</h2>
        <ol className="flex flex-col gap-3 text-[15px]">
          <li><strong>1.</strong> Зураг, хэмжээгээ илгээнэ.</li>
          <li><strong>2.</strong> 1 ажлын өдөрт үнэ, хугацааны санал SMS-ээр ирнэ.</li>
          <li><strong>3.</strong> Зөвшөөрч QPay-ээр төлөхөд үйлдвэрлэл эхэлнэ.</li>
        </ol>
      </aside>
    </form>
  );
}
