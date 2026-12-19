"use client";

import { ImagePlus, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/input";
import { createClient } from "@/lib/supabase/client";
import { deleteHeroSlide, saveHeroSlide } from "./actions";
import { HeroSlider } from "./hero-slider";
import { heroSlideSchema, type HeroSlideInput } from "./schemas";

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif"];
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

const LINK_PRESETS = [
  { label: "Бүх бараа", href: "/products" },
  { label: "CNC зүсвэр", href: "/cnc" },
  { label: "Захиалгаар хийлгэх", href: "/custom-order" },
  { label: "Бидний тухай", href: "/about" },
];

export function HeroForm({ initial, categories }: { initial: HeroSlideInput; categories: { slug: string; name: string }[] }) {
  const router = useRouter();
  const [v, setV] = useState<HeroSlideInput>(initial);
  const [errors, setErrors] = useState<Partial<Record<keyof HeroSlideInput, string>>>({});
  const [uploading, setUploading] = useState(false);
  const [pending, start] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);

  const set = <K extends keyof HeroSlideInput>(k: K, value: HeroSlideInput[K]) => {
    setV((p) => ({ ...p, [k]: value }));
    setErrors((e) => ({ ...e, [k]: undefined }));
  };

  async function onFile(file: File) {
    if (!IMAGE_TYPES.includes(file.type)) return toast.error("JPG, PNG, WEBP, AVIF зураг оруулна уу");
    if (file.size > MAX_IMAGE_BYTES) return toast.error("Зураг 8MB-аас ихгүй байна");
    setUploading(true);
    try {
      const ext = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
      const path = `hero/${crypto.randomUUID()}.${ext}`;
      const supabase = createClient();
      const { error } = await supabase.storage.from("product-images").upload(path, file, { contentType: file.type, cacheControl: "31536000" });
      if (error) throw error;
      set("imageUrl", supabase.storage.from("product-images").getPublicUrl(path).data.publicUrl);
    } catch (e) {
      console.error(e);
      toast.error("Зураг хуулахад алдаа гарлаа");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = heroSlideSchema.safeParse(v);
    if (!parsed.success) {
      const next: typeof errors = {};
      for (const issue of parsed.error.issues) {
        const k = issue.path[0] as keyof HeroSlideInput;
        next[k] ??= issue.message;
      }
      setErrors(next);
      return;
    }
    start(async () => {
      const r = await saveHeroSlide(parsed.data);
      if ("error" in r) return void toast.error(r.error);
      toast.success("Хадгаллаа");
      router.push("/admin/hero");
    });
  }

  function remove() {
    if (!v.id || !confirm("Энэ слайдыг устгах уу?")) return;
    const id = v.id;
    start(async () => {
      const r = await deleteHeroSlide(id);
      if ("error" in r) return void toast.error(r.error);
      toast.success("Устгалаа");
      router.push("/admin/hero");
    });
  }

  const presets = [...LINK_PRESETS, ...categories.map((c) => ({ label: c.name, href: `/category/${c.slug}` }))];

  return (
    <form onSubmit={submit} className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]" noValidate>
      <div className="flex flex-col gap-4">
        <Field label="Гарчиг" htmlFor="title" error={errors.title}>
          <Input id="title" value={v.title} onChange={(e) => set("title", e.target.value)} maxLength={120} aria-invalid={!!errors.title} required />
        </Field>
        <Field label="Дэд гарчиг" htmlFor="subtitle" error={errors.subtitle}>
          <Textarea id="subtitle" value={v.subtitle} onChange={(e) => set("subtitle", e.target.value)} maxLength={300} rows={3} />
        </Field>

        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-semibold">Зураг</span>
          <div className="flex flex-wrap items-center gap-3">
            <input
              ref={fileRef}
              type="file"
              accept={IMAGE_TYPES.join(",")}
              className="sr-only"
              id="hero-image"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void onFile(f);
              }}
            />
            <Button type="button" variant="outline" size="sm" disabled={uploading} onClick={() => fileRef.current?.click()}>
              <ImagePlus /> {uploading ? "Хуулж байна…" : v.imageUrl ? "Зураг солих" : "Зураг оруулах"}
            </Button>
            {v.imageUrl ? (
              <Button type="button" variant="ghost" size="sm" onClick={() => set("imageUrl", "")}>
                <X /> Хасах
              </Button>
            ) : null}
          </div>
          <p className="text-[13px] text-muted-foreground">4:3 харьцаатай, 1600px орчим өргөнтэй зураг тохиромжтой. JPG/PNG/WEBP · 8MB хүртэл.</p>
          <Input
            aria-label="Зургийн холбоос"
            placeholder="эсвэл зургийн холбоос (https://…)"
            value={v.imageUrl}
            onChange={(e) => set("imageUrl", e.target.value)}
            aria-invalid={!!errors.imageUrl}
          />
          {errors.imageUrl ? <p className="text-sm text-danger">{errors.imageUrl}</p> : null}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Товчны текст" htmlFor="ctaLabel" error={errors.ctaLabel}>
            <Input id="ctaLabel" value={v.ctaLabel} onChange={(e) => set("ctaLabel", e.target.value)} maxLength={40} placeholder="Жишээ: Одоо үзэх" />
          </Field>
          <Field label="Товчны холбоос" htmlFor="ctaHref" error={errors.ctaHref}>
            <Input id="ctaHref" value={v.ctaHref} onChange={(e) => set("ctaHref", e.target.value)} placeholder="/products" list="hero-link-presets" aria-invalid={!!errors.ctaHref} />
            <datalist id="hero-link-presets">
              {presets.map((p) => (
                <option key={p.href} value={p.href}>{p.label}</option>
              ))}
            </datalist>
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Эхлэх (УБ цаг)" htmlFor="startsAt" hint="Хоосон бол шууд" error={errors.startsAt}>
            <Input id="startsAt" type="datetime-local" value={v.startsAt} onChange={(e) => set("startsAt", e.target.value)} />
          </Field>
          <Field label="Дуусах (УБ цаг)" htmlFor="endsAt" hint="Хоосон бол хугацаагүй" error={errors.endsAt}>
            <Input id="endsAt" type="datetime-local" value={v.endsAt} onChange={(e) => set("endsAt", e.target.value)} aria-invalid={!!errors.endsAt} />
          </Field>
        </div>

        <label className="flex items-center gap-3 text-[15px]">
          <input type="checkbox" checked={v.isActive} onChange={(e) => set("isActive", e.target.checked)} className="size-5 accent-foreground" />
          Идэвхтэй (нүүр хуудсанд харуулах)
        </label>

        <div className="flex flex-wrap gap-3 pt-2">
          <Button type="submit" disabled={pending || uploading}>{pending ? "Хадгалж байна…" : "Хадгалах"}</Button>
          <Button type="button" variant="secondary" onClick={() => router.push("/admin/hero")}>Болих</Button>
          {v.id ? (
            <Button type="button" variant="ghost" className="ml-auto text-danger" disabled={pending} onClick={remove}>
              Устгах
            </Button>
          ) : null}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <span className="text-sm font-semibold">Урьдчилан харах</span>
        <div className="overflow-hidden rounded border">
          <HeroSlider
            preview
            slides={[
              {
                id: "preview",
                title: v.title || "Гарчиг",
                subtitle: v.subtitle || null,
                imageUrl: v.imageUrl || null,
                ctaLabel: v.ctaLabel || null,
                ctaHref: v.ctaHref || null,
              },
            ]}
          />
        </div>
      </div>
    </form>
  );
}
