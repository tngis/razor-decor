"use client";

import { CalendarDays, Check, EyeOff, ShoppingCart } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Badge } from "@/features/admin/ui/badge";
import { Button } from "@/features/admin/ui/button";
import { Card } from "@/features/admin/ui/card";
import { Checkbox } from "@/features/admin/ui/checkbox";
import { useConfirm } from "@/features/admin/ui/confirm";
import { InfoChip } from "@/features/admin/ui/info-chip";
import { offline } from "@/features/admin/ui/offline";
import { Stars } from "@/features/admin/ui/stars";
import { formatDateTime } from "@/lib/format";
import { setReviewStatus } from "./actions";
import { REVIEW_STATUS_LABEL, REVIEW_STATUS_TONE, type ReviewStatus } from "./labels";

export type AdminReviewRow = {
  id: string;
  productName: string;
  productSlug: string | null;
  orderId: string | null;
  orderNumber: string | null;
  userId: string | null;
  authorName: string;
  rating: number;
  body: string | null;
  images: string[]; // signed URLs
  status: ReviewStatus;
  createdAt: string;
};

export function ReviewsList({ rows }: { rows: AdminReviewRow[] }) {
  const [selected, setSelected] = useState<string[]>([]);
  const [pending, start] = useTransition();
  const [active, setActive] = useState("");
  const [confirm, confirmDialog] = useConfirm();
  // Only what is on the page: another page or filter leaves the old choice behind.
  const picked = rows.filter((r) => selected.includes(r.id)).map((r) => r.id);

  function apply(ids: string[], status: ReviewStatus, key: string) {
    setActive(key);
    start(async () => {
      const r = await setReviewStatus(ids, status).catch(offline);
      if ("error" in r) return void toast.error(r.error);
      const many = ids.length > 1 ? `${ids.length} сэтгэгдлийг` : "Сэтгэгдлийг";
      toast.success(status === "hidden" ? `${many} нуулаа.` : `${many} нийтэллээ.`);
      setSelected((s) => s.filter((id) => !ids.includes(id)));
    });
  }

  async function hidePicked() {
    const ok = await confirm({
      title: `${picked.length} сэтгэгдлийг нуух уу?`,
      description: "Дэлгүүрт харагдахгүй болж, барааны дундаж үнэлгээнээс хасагдана.",
      confirmLabel: "Нуух",
    });
    if (ok) apply(picked, "hidden", "all-hidden");
  }

  return (
    <div className="space-y-3">
      {confirmDialog}
      <div className="flex min-h-9 flex-wrap items-center gap-x-3 gap-y-2 px-1">
        <label className="flex cursor-pointer items-center gap-2.5 text-sm">
          <Checkbox checked={picked.length === rows.length} onChange={(e) => setSelected(e.target.checked ? rows.map((r) => r.id) : [])} />
          Бүгдийг сонгох
        </label>
        {picked.length ? (
          <>
            <span role="status" className="text-sm tabular-nums text-muted-foreground">
              {picked.length} сонгосон
            </span>
            <span className="flex gap-2">
              <Button size="sm" variant="secondary" disabled={pending} loading={pending && active === "all-hidden"} onClick={() => void hidePicked()}>
                Нуух
              </Button>
              <Button size="sm" variant="secondary" disabled={pending} loading={pending && active === "all-published"} onClick={() => apply(picked, "published", "all-published")}>
                Нийтлэх
              </Button>
            </span>
          </>
        ) : null}
      </div>

      <ul className="space-y-3">
        {rows.map((r) => (
          <li key={r.id}>
            <Card className="space-y-3 p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex min-w-0 items-start gap-3">
                  <Checkbox
                    className="mt-1"
                    aria-label={`${r.productName}, ${r.authorName}: сонгох`}
                    checked={picked.includes(r.id)}
                    onChange={(e) => setSelected((s) => (e.target.checked ? [...s, r.id] : s.filter((id) => id !== r.id)))}
                  />
                  <div className="min-w-0 space-y-1">
                    {r.productSlug ? (
                      <Link href={`/products/${r.productSlug}`} target="_blank" className="font-medium underline-offset-4 hover:underline">
                        {r.productName}
                      </Link>
                    ) : (
                      <p className="font-medium">{r.productName}</p>
                    )}
                    <div className="flex flex-wrap items-center gap-1.5 text-sm">
                      {r.userId ? (
                        <Link href={`/admin/customers/${r.userId}`} className="underline-offset-4 hover:underline">
                          {r.authorName}
                        </Link>
                      ) : (
                        r.authorName
                      )}
                      <InfoChip icon={CalendarDays}>{formatDateTime(r.createdAt)}</InfoChip>
                      {r.orderId && r.orderNumber ? (
                        <InfoChip icon={ShoppingCart} href={`/admin/orders/${r.orderId}`}>
                          {r.orderNumber}
                        </InfoChip>
                      ) : null}
                    </div>
                  </div>
                </div>
                <Badge tone={REVIEW_STATUS_TONE[r.status]}>{REVIEW_STATUS_LABEL[r.status]}</Badge>
              </div>

              <Stars rating={r.rating} />
              {r.body ? (
                <p className="whitespace-pre-line text-sm/relaxed wrap-anywhere">{r.body}</p>
              ) : (
                <p className="text-sm text-muted-foreground">Бичвэргүй, зөвхөн үнэлгээ.</p>
              )}
              {r.images.length ? (
                <ul className="flex flex-wrap gap-2">
                  {r.images.map((src, i) => (
                    <li key={src}>
                      <a href={src} target="_blank" rel="noreferrer" className="block size-16 overflow-hidden rounded-md bg-secondary">
                        {/* eslint-disable-next-line @next/next/no-img-element -- short-lived signed URLs */}
                        <img src={src} alt={`Зураг ${i + 1}`} className="size-full object-cover" loading="lazy" />
                      </a>
                    </li>
                  ))}
                </ul>
              ) : null}

              <div className="pt-1">
                {r.status === "published" ? (
                  <Button size="sm" variant="secondary" disabled={pending} loading={pending && active === r.id} onClick={() => apply([r.id], "hidden", r.id)}>
                    <EyeOff aria-hidden /> Нуух
                  </Button>
                ) : (
                  <Button size="sm" disabled={pending} loading={pending && active === r.id} onClick={() => apply([r.id], "published", r.id)}>
                    <Check aria-hidden /> Нийтлэх
                  </Button>
                )}
              </div>
            </Card>
          </li>
        ))}
      </ul>
    </div>
  );
}
