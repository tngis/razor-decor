"use client";

import { CalendarRange, CircleAlert, Copy, Ellipsis, ExternalLink, Package, Receipt, Rocket, Square, Trash2 } from "lucide-react";
import Link from "next/link";
import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/features/admin/ui/button";
import { Card } from "@/features/admin/ui/card";
import { useConfirm } from "@/features/admin/ui/confirm";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/features/admin/ui/dropdown-menu";
import { offline } from "@/features/admin/ui/offline";
import { cn } from "@/lib/utils";
import { deleteSaleEvent, setSaleEventActive } from "./actions";
import type { SaleEventListRow } from "./queries";
import { toUbInput, type SaleStatus } from "./schema";
import { SaleStatusBadge } from "./status-badge";
import { periodLabel } from "./studio/model";
import { removeQuestion, stopQuestion } from "./studio/use-studio";

export type EventCard = SaleEventListRow & {
  status: SaleStatus;
  /** Its time is over: a draft that can no longer start. */
  past: boolean;
};

/** The events as cards. The whole card opens the event; the menu has what can be done without opening it. */
export function EventList({ events, enabled }: { events: EventCard[]; /** Sales are switched on in the shop. */ enabled: boolean }) {
  return (
    <ul className="space-y-3">
      {events.map((e) => (
        <li key={e.id}>
          <EventRow event={e} enabled={enabled} />
        </li>
      ))}
    </ul>
  );
}

function EventRow({ event: e, enabled }: { event: EventCard; enabled: boolean }) {
  const [confirm, confirmDialog] = useConfirm();
  const [pending, start] = useTransition();
  const off = e.status === "draft" || e.status === "stopped";
  const problem = e.status === "ended" ? null : !e.products ? "Бараа сонгоогүй — дор хаяж нэг бараа хэрэгтэй" : e.past ? "Дуусах хугацаа өнгөрсөн — шинэ хугацаа сонгоно уу" : null;

  const run = (work: () => Promise<{ error: string } | object>, done: string) =>
    start(async () => {
      const r = await work().catch(offline);
      if ("error" in r) toast.error(r.error as string);
      else toast.success(done);
    });

  async function publish() {
    const now = Date.parse(e.starts_at) <= Date.now();
    const ok = await confirm({
      title: `«${e.name}»-г нийтлэх үү?`,
      description: !enabled
        ? "Арга хэмжээ унтраалттай тул асаах хүртэл дэлгүүрт үйлчлэхгүй."
        : now
          ? "Хямдрал дэлгүүрт шууд эхэлнэ."
          : `${periodLabel(toUbInput(e.starts_at), toUbInput(e.ends_at))} хугацаанд өөрөө эхэлж, дуусна.`,
      confirmLabel: !enabled ? "Нийтлэх" : now ? "Одоо эхлүүлэх" : "Товлох",
    });
    if (ok) run(() => setSaleEventActive(e.id, true), !enabled ? "Нийтлэгдлээ" : now ? "Хямдрал эхэллээ" : "Арга хэмжээг товлолоо");
  }

  async function stop() {
    if (await confirm(stopQuestion(e.name, e.status === "live"))) run(() => setSaleEventActive(e.id, false), `«${e.name}» зогслоо`);
  }

  async function remove() {
    if (await confirm(removeQuestion(e.name))) run(() => deleteSaleEvent(e.id), "Арга хэмжээг устгалаа");
  }

  return (
    <Card className={cn("relative flex items-start gap-4 rounded-2xl p-4 transition-colors has-[a:hover]:bg-muted sm:p-5", e.status === "ended" && "bg-card/60")}>
      {confirmDialog}
      <div className="flex aspect-[3/1] w-40 shrink-0 items-center justify-center overflow-hidden rounded-md bg-muted text-xs text-muted-foreground max-sm:hidden">
        {e.banner_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={e.banner_url} alt="" className="size-full object-cover" />
        ) : (
          "Баннергүй"
        )}
      </div>
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <h2 className="wrap-anywhere text-lg font-semibold">
            {/* The link's `after` covers the card. */}
            <Link href={`/admin/promotions/${e.id}`} className="after:absolute after:inset-0 after:rounded-2xl">
              {e.name}
            </Link>
          </h2>
          <SaleStatusBadge status={e.status} />
        </div>
        <ul className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs tabular-nums text-muted-foreground [&_svg]:size-3.5 [&_svg]:shrink-0 [&>li]:inline-flex [&>li]:items-center [&>li]:gap-1">
          <li>
            <CalendarRange aria-hidden />
            {periodLabel(toUbInput(e.starts_at), toUbInput(e.ends_at))}
          </li>
          <li>
            <Package aria-hidden />
            {e.products} бараа{e.discount ? ` · ${e.discount}` : ""}
          </li>
          {e.orderLines ? (
            <li>
              <Receipt aria-hidden />
              {e.orderLines} захиалгын мөр
            </li>
          ) : null}
          {e.priority ? <li>Эрэмбэ {e.priority}</li> : null}
        </ul>
        {problem ? (
          <p className="flex items-center gap-1.5 text-xs text-danger">
            <CircleAlert className="size-3.5 shrink-0" aria-hidden />
            {problem}
          </p>
        ) : e.status === "ended" ? (
          <p className="text-xs text-muted-foreground">Дууссан — дахин явуулах бол хуулна уу.</p>
        ) : null}
      </div>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" loading={pending} aria-label={`${e.name}: үйлдлүүд`} className="relative z-10 -mr-1 -mt-1 shrink-0">
            <Ellipsis />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {enabled && e.status === "live" ? (
            <DropdownMenuItem asChild>
              <a href="/sale" target="_blank" rel="noreferrer">
                <ExternalLink />
                Дэлгүүрт харах
              </a>
            </DropdownMenuItem>
          ) : null}
          {off && !problem ? (
            <DropdownMenuItem onSelect={() => void publish()}>
              <Rocket />
              Нийтлэх
            </DropdownMenuItem>
          ) : null}
          <DropdownMenuItem asChild>
            <Link href={`/admin/promotions/new?copy=${e.id}`}>
              <Copy />
              Хуулах
            </Link>
          </DropdownMenuItem>
          {e.status === "live" || e.status === "scheduled" ? (
            <DropdownMenuItem onSelect={() => void stop()}>
              <Square />
              Зогсоох
            </DropdownMenuItem>
          ) : e.orderLines ? null : (
            <DropdownMenuItem onSelect={() => void remove()} className="text-danger [&_svg]:text-danger">
              <Trash2 />
              Устгах
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </Card>
  );
}
