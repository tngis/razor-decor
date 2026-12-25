"use client";

import { ChevronDown, Power, PowerOff } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { offline } from "@/features/admin/ui/offline";
import { formatDateTime } from "@/lib/format";
import { setFeatureFlag } from "./actions";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { Card } from "./ui/card";
import { useConfirm } from "./ui/confirm";

export type FlagRow = { key: string; enabled: boolean; description: string | null; updatedAt: string; updatedBy: string | null };

const LABEL: Record<string, string> = {
  cnc_orders: "CNC захиалга",
  loyalty_points: "Урамшууллын оноо",
  notifications: "Сайтын мэдэгдэл",
  blog: "Блог",
  sale_events: "Арга хэмжээ",
  profile_extended: "Дэлгэрэнгүй профайл",
  plate_customizer: "Дугаарын хавтангийн тохируулга",
  reviews: "Сэтгэгдэл, үнэлгээ",
  crisp_chat: "Crisp чат",
  hero_3d: "3D загвар",
};

/** Rows that no code of the shop reads: switching them changes nothing there. */
const UNREAD = new Set(["plate_customizer", "reviews", "crisp_chat", "hero_3d"]);

const labelOf = (row: FlagRow) => LABEL[row.key] ?? row.key;

/** One press opens a part of the shop to everyone, so each one asks first. */
export function FlagList({ rows }: { rows: FlagRow[] }) {
  const [confirm, confirmDialog] = useConfirm();
  const [pending, start] = useTransition();
  const [active, setActive] = useState("");

  async function toggle(row: FlagRow) {
    const label = labelOf(row);
    const ok = await confirm({
      title: row.enabled ? `«${label}»-г хаах уу?` : `«${label}»-г нээх үү?`,
      description: UNREAD.has(row.key)
        ? "Сайт энэ тохиргоог одоогоор уншдаггүй тул харагдах өөрчлөлт гарахгүй."
        : row.enabled
          ? "Харилцагчид энэ боломжийг дахин харахгүй. Өмнө нь үүссэн өгөгдөл хадгалагдсан хэвээр үлдэнэ."
          : "Бүх харилцагчид шууд нээгдэнэ.",
      confirmLabel: row.enabled ? "Хаах" : "Нээх",
      destructive: row.enabled,
    });
    if (!ok) return;
    setActive(row.key);
    start(async () => {
      const r = await setFeatureFlag(row.key, !row.enabled).catch(offline);
      if ("error" in r) toast.error(r.error);
      else toast.success(row.enabled ? `«${label}» хаагдлаа.` : `«${label}» нээгдлээ.`);
    });
  }

  const list = (some: FlagRow[]) => (
    <ul className="space-y-4">
      {some.map((row) => (
        <li key={row.key}>
          <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-medium">{labelOf(row)}</h2>
                <Badge tone={row.enabled ? "success" : "neutral"}>{row.enabled ? "Нээлттэй" : "Хаалттай"}</Badge>
              </div>
              <p className="font-mono text-xs text-muted-foreground">{row.key}</p>
              {row.description ? <p className="text-sm">{row.description}</p> : null}
              <p className="text-xs tabular-nums text-muted-foreground">
                {formatDateTime(row.updatedAt)}
                {row.updatedBy ? ` · ${row.updatedBy}` : ""}
              </p>
            </div>
            <Button
              variant={row.enabled ? "secondary" : "primary"}
              className="shrink-0 max-sm:h-11"
              aria-label={`${labelOf(row)}: ${row.enabled ? "хаах" : "нээх"}`}
              disabled={pending}
              loading={pending && active === row.key}
              onClick={() => void toggle(row)}
            >
              {row.enabled ? <PowerOff aria-hidden /> : <Power aria-hidden />}
              {row.enabled ? "Хаах" : "Нээх"}
            </Button>
          </Card>
        </li>
      ))}
    </ul>
  );

  const unread = rows.filter((r) => UNREAD.has(r.key));
  return (
    <div className="space-y-4">
      {confirmDialog}
      {list(rows.filter((r) => !UNREAD.has(r.key)))}
      {unread.length ? (
        <details className="group">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 py-3 [&::-webkit-details-marker]:hidden">
            <span>
              <span className="block font-medium">Сайтад холбогдоогүй ({unread.length})</span>
              <span className="block text-sm text-muted-foreground">Асааж, унтраасан ч дэлгүүрт өөрчлөлт гарахгүй</span>
            </span>
            <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden />
          </summary>
          <div className="pt-2">{list(unread)}</div>
        </details>
      ) : null}
    </div>
  );
}
