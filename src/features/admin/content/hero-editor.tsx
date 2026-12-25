"use client";

import { CircleAlert, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { BackLink, useLeaveTo } from "@/features/admin/ui/back-link";
import { Button } from "@/features/admin/ui/button";
import { Card } from "@/features/admin/ui/card";
import { useConfirm } from "@/features/admin/ui/confirm";
import { DateTimePicker } from "@/features/admin/ui/date-time-picker";
import { focusInvalid, useLeaveGuard } from "@/features/admin/ui/form-parts";
import { ImageField } from "@/features/admin/ui/image-field";
import { InPlaceText } from "@/features/admin/ui/in-place-text";
import { Field, FieldError, Input, Textarea } from "@/features/admin/ui/input";
import { offline, unsure } from "@/features/admin/ui/offline";
import { Segment } from "@/features/admin/ui/segment";
import { uploadImage } from "@/features/admin/upload-image";
import { cn } from "@/lib/utils";
import { deleteHeroSlide, saveHeroSlide } from "./actions";
import { HeroCard } from "./hero-cards";
import type { LinkOption } from "./hero-links";
import { LinkPicker } from "./link-picker";
import { fromUbInput, heroSlideSchema, heroStatus, type HeroSlideInput, type HeroStatus } from "./schemas";

const LIST = "/admin/hero";
/** Where a new button leads until another page is chosen. */
const FIRST_LINK = "/products";

const TEXT = {
  title: { label: "Гарчиг", max: 120 },
  subtitle: { label: "Дэд гарчиг", max: 300 },
  ctaLabel: { label: "Товчны текст", max: 40 },
} as const;
type TextField = keyof typeof TEXT;

const STATUS_TEXT: Record<HeroStatus, string> = {
  live: "Одоо нүүр хуудсанд",
  scheduled: "Товлосон",
  ended: "Хугацаа нь дууссан",
  hidden: "Ноорог",
};

/** One banner of the home page: the card itself, written on where it stands, then its picture and where it leads. */
export function HeroEditor({ initial, links, serverNow }: { initial: HeroSlideInput; links: LinkOption[]; serverNow: number }) {
  const router = useRouter();
  const leaveTo = useLeaveTo(LIST);
  const [confirm, confirmDialog] = useConfirm();
  const [v, setV] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [now, setNow] = useState(serverNow);
  const [errors, setErrors] = useState<Partial<Record<keyof HeroSlideInput, string>>>({});
  const [busy, setBusy] = useState<"draft" | "publish" | "delete" | null>(null);
  const [uploading, setUploading] = useState(false);
  const [view, setView] = useState<"desktop" | "phone">("desktop");
  const [editing, setEditing] = useState<TextField | null>(null);
  const [titleLines, setTitleLines] = useState(0);
  const dirty = JSON.stringify(v) !== JSON.stringify(saved);
  const leaveDialog = useLeaveGuard(dirty);

  const published = saved.isActive;
  const status = saved.id ? statusOf(saved, now) : null;

  function set<K extends keyof HeroSlideInput>(key: K, value: HeroSlideInput[K]) {
    setV((p) => ({ ...p, [key]: value, ...(key === "ctaLabel" && value && !p.ctaHref ? { ctaHref: FIRST_LINK } : null) }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  }

  async function save(isActive: boolean) {
    // A button without words is no button.
    const parsed = heroSlideSchema.safeParse({ ...v, ctaHref: v.ctaLabel.trim() ? v.ctaHref : "", isActive });
    if (!parsed.success) {
      const next: typeof errors = {};
      for (const issue of parsed.error.issues) next[issue.path[0] as keyof HeroSlideInput] ??= issue.message;
      setErrors(next);
      return focusInvalid();
    }
    const at = Date.now();
    const willShow = statusOf(parsed.data, at) === "live";
    if (status === "live") {
      const ok = await confirm(
        willShow
          ? { title: "Одоо нүүр хуудсанд шууд солигдоно", description: "Энэ баннер яг одоо нүүр хуудсанд гарч байна. Хадгалмагц дэлгүүрт солигдоно.", confirmLabel: "Хадгалах" }
          : {
              title: "Нүүр хуудаснаас буух уу?",
              description: isActive ? "Сонгосон хугацаанд нь одоо багтахгүй тул хадгалмагц нүүр хуудаснаас алга болно." : "Ноорог болгомогц нүүр хуудаснаас алга болно. Дараа нь дахин нийтэлж болно.",
              confirmLabel: isActive ? "Хадгалах" : "Ноорог болгох",
              destructive: true,
            },
      );
      if (!ok) return;
    }
    setBusy(isActive ? "publish" : "draft");
    const r = await saveHeroSlide(parsed.data).catch(v.id ? offline : unsure);
    if ("error" in r) {
      setBusy(null);
      return void toast.error(r.error);
    }
    toast.success(!isActive ? "Ноорог хадгалагдлаа." : published ? "Хадгалагдлаа." : willShow ? "Нийтлэгдлээ — нүүр хуудсанд гарлаа." : "Нийтлэгдлээ — хугацаа нь болохоор гарна.");
    // The button stays busy until the banner's own page opens.
    if (!v.id) return router.replace(`${LIST}/${r.id}`);
    const done = { ...parsed.data, id: r.id };
    setSaved(done);
    // What was typed while it was being saved stays.
    setV((p) => (p === v ? done : p));
    setNow(at);
    setBusy(null);
  }

  async function remove() {
    if (!v.id) return;
    const ok = await confirm({
      title: "Баннерыг устгах уу?",
      description: status === "live" ? "Одоо нүүр хуудсанд байгаа тул шууд алга болно. Сэргээх боломжгүй." : "Устгасан баннерыг сэргээх боломжгүй.",
      confirmLabel: "Устгах",
      destructive: true,
    });
    if (!ok) return;
    setBusy("delete");
    const r = await deleteHeroSlide(v.id).catch(offline);
    if ("error" in r) {
      setBusy(null);
      return void toast.error(r.error);
    }
    toast.success("Баннерыг устгалаа.");
    leaveTo();
  }

  const inPlace = (field: TextField, placeholder: string, more?: Partial<React.ComponentProps<typeof InPlaceText>>) => (
    <InPlaceText
      label={TEXT[field].label}
      maxLength={TEXT[field].max}
      value={v[field]}
      onChange={(text) => set(field, text)}
      placeholder={placeholder}
      invalid={!!errors[field]}
      onEditing={(on) => setEditing(on ? field : null)}
      {...more}
    />
  );

  return (
    <div className="space-y-6">
      {confirmDialog}
      {leaveDialog}
      <header className="field-edge sticky top-16 z-30 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg bg-card p-3 sm:gap-x-4 sm:px-4 lg:top-2">
        <BackLink href={LIST}>
          <span className="max-sm:sr-only">Нүүрний баннер</span>
        </BackLink>
        <h1 className="min-w-0 flex-1 truncate text-lg font-semibold sm:basis-48">{v.title.trim() || (v.id ? "Нэргүй баннер" : "Шинэ баннер")}</h1>
        <p role="status" className="whitespace-nowrap text-sm text-muted-foreground">
          {dirty ? "Хадгалаагүй өөрчлөлт" : status ? STATUS_TEXT[status] : "Шинэ"}
        </p>
        <div className="flex items-center gap-2 max-sm:w-full max-sm:[&>*]:flex-1">
          <Button type="button" size="sm" variant="secondary" loading={busy === "draft"} disabled={busy !== null || uploading || (!dirty && !published && !!v.id)} onClick={() => void save(false)}>
            {published ? "Ноорог болгох" : "Ноорог хадгалах"}
          </Button>
          <Button type="button" size="sm" loading={busy === "publish"} disabled={busy !== null || uploading || (published && !dirty)} onClick={() => void save(true)}>
            {published ? "Хадгалах" : "Нийтлэх"}
          </Button>
        </div>
      </header>

      <Card className="space-y-6 p-4 sm:p-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Эхлэх" htmlFor="startsAt" hint="Хоосон бол нийтэлмэгц гарна." error={errors.startsAt}>
            <DateTimePicker id="startsAt" label="Эхлэх" value={v.startsAt} onChange={(x) => set("startsAt", x)} clearable invalid={!!errors.startsAt} />
          </Field>
          <Field label="Дуусах" htmlFor="endsAt" hint="Хоосон бол хугацаагүй гарна. Улаанбаатарын цагаар." error={errors.endsAt}>
            <DateTimePicker
              id="endsAt"
              label="Дуусах"
              value={v.endsAt}
              onChange={(x) => set("endsAt", x)}
              defaultTime="23:59"
              min={v.startsAt.slice(0, 10) || undefined}
              clearable
              invalid={!!errors.endsAt}
            />
          </Field>
        </div>

        <section aria-label="Баннер" className="space-y-3">
          <Segment
            label="Харагдац"
            name="hero-view"
            value={view}
            onChange={setView}
            options={[
              { value: "desktop", label: "Компьютер" },
              { value: "phone", label: "Утас" },
            ]}
            className="max-md:hidden"
          />
          <div className="rounded-lg bg-page p-2 md:p-6">
            <div className={cn("shop-look mx-auto", view === "phone" ? "max-w-[22.375rem]" : "max-w-3xl")}>
              <HeroCard
                preview
                slide={{ id: "preview", title: v.title, subtitle: v.subtitle || null, imageUrl: v.imageUrl || null, ctaLabel: v.ctaLabel || null, ctaHref: v.ctaHref || null }}
                fields={{
                  title: inPlace("title", "Гарчиг бичнэ үү", { onLines: setTitleLines }),
                  subtitle: inPlace("subtitle", "+ Дэд гарчиг нэмэх", { paragraphs: true }),
                  ctaLabel: inPlace("ctaLabel", "+ Товч", { nowrap: true }),
                }}
              />
            </div>
          </div>
          <p className="text-pretty text-sm text-muted-foreground max-md:hidden">
            Текст дээр дарж засна.{view === "phone" ? " Утсанд дэд гарчиг харагдахгүй." : ""}
            {editing ? (
              <span className="ml-2 font-medium tabular-nums text-foreground">
                {TEXT[editing].label} · {v[editing].length}/{TEXT[editing].max}
              </span>
            ) : null}
          </p>
          {titleLines > 3 ? (
            <p role="status" className="flex items-center gap-1.5 text-sm text-warning">
              <CircleAlert className="size-4 shrink-0" aria-hidden />
              Гарчиг {titleLines} мөр болж байна. Дэлгүүрт 3 мөрөөс цааш тасарна — богиносгоно уу.
            </p>
          ) : null}
          <div className="max-md:hidden">
            <FieldError>{errors.title ?? errors.subtitle ?? errors.ctaLabel}</FieldError>
          </div>

          {/* On a phone the words on the card are too small to tap. */}
          <div className="space-y-4 md:hidden">
            <Field label="Гарчиг" htmlFor="title" error={errors.title}>
              <Input id="title" value={v.title} maxLength={TEXT.title.max} aria-invalid={!!errors.title || undefined} aria-describedby={errors.title ? "title-error" : undefined} onChange={(e) => set("title", e.target.value)} />
            </Field>
            <Field label="Дэд гарчиг" htmlFor="subtitle" hint="Компьютер дээр гарна, ихэнх утсанд багтахгүй." error={errors.subtitle}>
              <Textarea id="subtitle" value={v.subtitle} maxLength={TEXT.subtitle.max} rows={3} onChange={(e) => set("subtitle", e.target.value)} />
            </Field>
            <Field label="Товчны текст" htmlFor="ctaLabel" hint="Хоосон бол товчгүй." error={errors.ctaLabel}>
              <Input id="ctaLabel" value={v.ctaLabel} maxLength={TEXT.ctaLabel.max} placeholder="Жишээ: Одоо үзэх" onChange={(e) => set("ctaLabel", e.target.value)} />
            </Field>
          </div>
        </section>

        {v.ctaLabel ? (
          <section className="space-y-2">
            <h2 className="text-sm font-semibold">Товч дарахад хаашаа очих вэ</h2>
            <LinkPicker
              id="ctaHref"
              text={v.ctaLabel.trim() || "…"}
              value={v.ctaHref}
              options={links}
              error={errors.ctaHref}
              onChange={(href) => set("ctaHref", href)}
              onRemove={() => {
                set("ctaLabel", "");
                set("ctaHref", "");
              }}
            />
          </section>
        ) : null}

        <section className="space-y-3">
          <h2 className="text-sm font-semibold">Зураг</h2>
          <div className="grid gap-4 sm:grid-cols-[17rem_minmax(0,1fr)]">
            <ImageField
              label="Баннер зураг"
              value={v.imageUrl}
              onChange={(url) => set("imageUrl", url)}
              upload={(file) => uploadImage(file, "hero")}
              onBusyChange={setUploading}
              hint="16:9 харьцаатай, 1600px орчим өргөнтэй. JPG / PNG / WebP · 8MB хүртэл"
              className="aspect-video"
            />
            <Field label="Эсвэл зургийн холбоос" htmlFor="imageUrl" hint="Текст зүүн талд байрлах тул гол зүйл нь баруун талдаа байгаа зураг тохиромжтой." error={errors.imageUrl}>
              <Input
                id="imageUrl"
                inputMode="url"
                value={v.imageUrl}
                maxLength={1000}
                placeholder="https://…"
                aria-invalid={!!errors.imageUrl || undefined}
                aria-describedby={errors.imageUrl ? "imageUrl-error" : undefined}
                onChange={(e) => set("imageUrl", e.target.value)}
              />
            </Field>
          </div>
        </section>
      </Card>

      {v.id ? (
        <div className="flex justify-end">
          <Button type="button" variant="ghost" className="text-danger" loading={busy === "delete"} disabled={busy !== null} onClick={() => void remove()}>
            <Trash2 />
            Баннерыг устгах
          </Button>
        </div>
      ) : null}
    </div>
  );
}

function statusOf(v: HeroSlideInput, now: number): HeroStatus {
  return heroStatus({ is_active: v.isActive, starts_at: fromUbInput(v.startsAt), ends_at: fromUbInput(v.endsAt) }, now);
}
