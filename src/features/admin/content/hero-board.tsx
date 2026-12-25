"use client";

import { ArrowRight, Ellipsis, EyeOff, GalleryHorizontal, GripVertical, ImageOff, Plus, Rocket, Trash2 } from "lucide-react";
import Link from "next/link";
import { useOptimistic, useTransition } from "react";
import { toast } from "sonner";
import { Badge, type BadgeTone } from "@/features/admin/ui/badge";
import { Button } from "@/features/admin/ui/button";
import { useConfirm } from "@/features/admin/ui/confirm";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/features/admin/ui/dropdown-menu";
import { EmptyState } from "@/features/admin/ui/empty-state";
import { offline } from "@/features/admin/ui/offline";
import { useDragSort } from "@/features/admin/ui/use-drag-sort";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { deleteHeroSlide, reorderHeroSlides, setHeroSlideActive } from "./actions";
import { HeroCards } from "./hero-cards";
import { HERO_STATUS_LABEL, type HeroSlideRow, type HeroStatus } from "./schemas";

export type BoardSlide = HeroSlideRow & {
  status: HeroStatus;
  /** The page its button opens, by name where it has one. */
  leadsTo: string | null;
};

const TONE: Record<HeroStatus, BadgeTone> = { live: "success", scheduled: "amber", ended: "neutral", hidden: "neutral" };

/** What is on the home page now, and every banner under it in the order the shop shows them. */
export function HeroBoard({ slides, cncEnabled }: { slides: BoardSlide[]; cncEnabled: boolean }) {
  const [order, setOrder] = useOptimistic(slides);
  const [, start] = useTransition();
  const live = order.filter((s) => s.status === "live");
  const sort = useDragSort(
    order,
    (s) => s.id,
    (next) =>
      start(async () => {
        setOrder(next);
        const r = await reorderHeroSlides(next.map((s) => s.id)).catch(offline);
        if ("error" in r) toast.error(r.error);
        else toast.success("Дараалал хадгалагдлаа.");
      }),
  );

  return (
    <div className="space-y-10">
      <section className="space-y-3" aria-labelledby="hero-now">
        <h2 id="hero-now" className="text-lg font-semibold">
          Одоо нүүр хуудсанд
        </h2>
        <div className="space-y-3 rounded-lg bg-card p-3 sm:p-4">
          <div className="shop-look">
            <HeroCards
              preview
              cncEnabled={cncEnabled}
              slides={live.map((s) => ({ id: s.id, title: s.title, subtitle: s.subtitle, imageUrl: s.image_url, ctaLabel: s.cta_label, ctaHref: s.cta_href }))}
            />
          </div>
          <p className="text-pretty text-sm text-muted-foreground">
            {!live.length
              ? "Нийтэлсэн баннер алга тул дэлгүүрийн үндсэн хоёр карт гарч байна."
              : live.length === 1
                ? "Хоёр дахь баннер нийтлэх хүртэл баруун талд дэлгүүрийн үндсэн карт гарна."
                : live.length === 2
                  ? "Эхний баннер зүүн талд, хоёр дахь нь баруун талд байна."
                  : `Эхний баннер зүүн талд, бусад ${live.length - 1} нь баруун талд ээлжилнэ.`}
          </p>
        </div>
      </section>

      <section className="space-y-3" aria-labelledby="hero-all">
        <h2 id="hero-all" className="text-lg font-semibold">
          Бүх баннер
        </h2>
        {order.length ? (
          <>
            <p aria-live="polite" className="sr-only">
              {sort.said}
            </p>
            <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {sort.items.map((s) => (
                <li key={s.id} data-sort-key={s.id} className={cn("transition-opacity", sort.dragging === s.id && "opacity-60")}>
                  <BoardCard
                    slide={s}
                    place={placeOf(s, live)}
                    handle={
                      order.length > 1 ? (
                        <button
                          type="button"
                          {...sort.handleProps(s)}
                          aria-label={`${s.title}: чирж, эсвэл сумаар байрыг нь солих`}
                          className="on-image absolute left-1.5 top-1.5 flex size-10 cursor-grab touch-none items-center justify-center rounded-md active:cursor-grabbing md:size-8"
                        >
                          <GripVertical className="size-4" aria-hidden />
                        </button>
                      ) : null
                    }
                  />
                </li>
              ))}
            </ul>
          </>
        ) : (
          <EmptyState size="sm" icon={GalleryHorizontal} title="Баннер алга" description="Эхний баннер зүүн талд танилцуулга болж, дараагийнх нь баруун талд гарна." action={<AddBanner />} />
        )}
        <p className="text-sm text-muted-foreground">
          Хямдралын хуудасны баннер →{" "}
          <Link href="/admin/promotions" className="inline-flex items-center gap-0.5 text-foreground underline underline-offset-4">
            Арга хэмжээ
            <ArrowRight className="size-3.5" aria-hidden />
          </Link>
        </p>
      </section>
    </div>
  );
}

export function AddBanner() {
  return (
    <Button asChild>
      <Link href="/admin/hero/new">
        <Plus />
        Баннер нэмэх
      </Link>
    </Button>
  );
}

function placeOf(s: BoardSlide, live: BoardSlide[]) {
  const i = live.indexOf(s);
  if (i < 0) return null;
  if (i === 0) return "Зүүн талд гарч байна";
  return live.length > 2 ? `Баруун талд, ${i}-р ээлжид` : "Баруун талд гарч байна";
}

const REST: Record<Exclude<HeroStatus, "live">, string> = {
  scheduled: "Хугацаа нь болохоор өөрөө гарна",
  ended: "Дахин гаргах бол хугацааг нь өөрчилнө",
  hidden: "Нийтлэх хүртэл дэлгүүрт гарахгүй",
};

function BoardCard({ slide: s, place, handle }: { slide: BoardSlide; place: string | null; handle: React.ReactNode }) {
  const [confirm, confirmDialog] = useConfirm();
  const [pending, start] = useTransition();
  const run = (work: () => Promise<{ ok: true } | { error: string }>, done: string) =>
    start(async () => {
      const r = await work().catch(offline);
      if ("error" in r) toast.error(r.error);
      else toast.success(done);
    });

  async function hide() {
    const ok =
      s.status !== "live" ||
      (await confirm({
        title: `«${s.title}»-г нүүр хуудаснаас буулгах уу?`,
        description: "Ноорог болно. Дараа нь дахин нийтэлж болно.",
        confirmLabel: "Буулгах",
        destructive: true,
      }));
    if (ok) run(() => setHeroSlideActive(s.id, false), "Ноорог боллоо.");
  }

  async function remove() {
    const ok = await confirm({ title: `«${s.title}»-г устгах уу?`, description: "Устгасан баннерыг сэргээх боломжгүй.", confirmLabel: "Устгах", destructive: true });
    if (ok) run(() => deleteHeroSlide(s.id), "Баннерыг устгалаа.");
  }

  return (
    <article className="flex h-full flex-col gap-3 rounded-lg bg-card p-3">
      {confirmDialog}
      <div className="relative aspect-video overflow-hidden rounded-md bg-secondary">
        {s.image_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={s.image_url} alt="" loading="lazy" className="size-full object-cover" />
        ) : (
          <div className="flex size-full items-center justify-center gap-1.5 text-xs text-muted-foreground">
            <ImageOff className="size-4" aria-hidden />
            Зураггүй
          </div>
        )}
        {handle}
      </div>
      <div className="flex items-start justify-between gap-2">
        <h3 className="wrap-anywhere line-clamp-2 min-w-0 font-medium">{s.title}</h3>
        <Badge tone={TONE[s.status]} className="shrink-0">
          {HERO_STATUS_LABEL[s.status]}
        </Badge>
      </div>
      <p className="text-sm tabular-nums text-muted-foreground">{period(s)}</p>
      <p className="wrap-anywhere text-sm text-muted-foreground">{s.cta_label ? `«${s.cta_label}» → ${s.leadsTo}` : "Товчгүй"}</p>
      <p className="text-pretty text-sm">{place ?? <span className="text-muted-foreground">{REST[s.status as keyof typeof REST]}</span>}</p>
      <div className="mt-auto flex items-center justify-between gap-2">
        <Button asChild size="sm" variant="secondary">
          <Link href={`/admin/hero/${s.id}`}>
            Засах<span className="sr-only">: {s.title}</span>
          </Link>
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" loading={pending} aria-label={`${s.title}: үйлдлүүд`} className="md:size-9">
              <Ellipsis />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {s.is_active ? (
              <DropdownMenuItem onSelect={() => void hide()}>
                <EyeOff />
                Ноорог болгох
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem onSelect={() => run(() => setHeroSlideActive(s.id, true), "Нийтлэгдлээ.")}>
                <Rocket />
                Нийтлэх
              </DropdownMenuItem>
            )}
            <DropdownMenuItem onSelect={() => void remove()} className="text-danger [&_svg]:text-danger">
              <Trash2 />
              Устгах
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </article>
  );
}

function period({ starts_at: from, ends_at: to }: BoardSlide) {
  if (from && to)
    return (
      <>
        <span className="whitespace-nowrap">{formatDateTime(from)} –</span> <span className="whitespace-nowrap">{formatDateTime(to)}</span>
      </>
    );
  if (from) return `${formatDateTime(from)}-аас хойш`;
  return to ? `${formatDateTime(to)} хүртэл` : "Хугацаагүй";
}
