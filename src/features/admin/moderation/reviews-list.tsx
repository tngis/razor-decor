"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge, Stars } from "@/components/ui/misc";
import { formatDateTime } from "@/lib/format";
import { setReviewStatus } from "./actions";
import { REVIEW_STATUS_LABEL, REVIEW_STATUS_TONE, type ReviewStatus } from "./labels";

export type AdminReviewRow = {
  id: string;
  productName: string;
  productSlug: string | null;
  orderId: string | null;
  orderNumber: string | null;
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
  const visible = new Set(rows.map((r) => r.id));
  const picked = selected.filter((id) => visible.has(id));
  const allPicked = rows.length > 0 && picked.length === rows.length;

  function apply(ids: string[], status: ReviewStatus) {
    start(async () => {
      const r = await setReviewStatus(ids, status);
      if ("error" in r) toast.error(r.error);
      else {
        toast.success(status === "hidden" ? "Нуулаа" : "Нийтэллээ");
        setSelected((s) => s.filter((id) => !ids.includes(id)));
      }
    });
  }

  if (!rows.length) return <p className="rounded border p-6 text-center text-muted-foreground">Сэтгэгдэл алга</p>;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex min-h-9 items-center gap-2 text-sm">
          <input
            type="checkbox"
            className="size-4 accent-foreground"
            checked={allPicked}
            onChange={(e) => setSelected(e.target.checked ? rows.map((r) => r.id) : [])}
          />
          Бүгдийг сонгох
        </label>
        {picked.length ? (
          <>
            <span className="text-sm text-muted-foreground">{picked.length} сонгосон</span>
            <Button size="sm" variant="outline" disabled={pending} onClick={() => confirm(`${picked.length} сэтгэгдлийг нуух уу?`) && apply(picked, "hidden")}>
              Нуух
            </Button>
            <Button size="sm" variant="secondary" disabled={pending} onClick={() => apply(picked, "published")}>
              Нийтлэх
            </Button>
          </>
        ) : null}
      </div>
      <ul className="divide-y rounded border">
        {rows.map((r) => (
          <li key={r.id} className="flex gap-4 p-4">
            <input
              type="checkbox"
              aria-label="Сонгох"
              className="mt-1 size-4 shrink-0 accent-foreground"
              checked={picked.includes(r.id)}
              onChange={(e) => setSelected((s) => (e.target.checked ? [...s, r.id] : s.filter((x) => x !== r.id)))}
            />
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                {r.productSlug ? (
                  <Link href={`/products/${r.productSlug}`} target="_blank" className="font-semibold hover:underline">
                    {r.productName}
                  </Link>
                ) : (
                  <span className="font-semibold">{r.productName}</span>
                )}
                <Stars value={r.rating} />
                <Badge tone={REVIEW_STATUS_TONE[r.status]}>{REVIEW_STATUS_LABEL[r.status]}</Badge>
              </div>
              <p className="text-sm text-muted-foreground">
                {r.authorName} · {formatDateTime(r.createdAt)}
                {r.orderId && r.orderNumber ? (
                  <>
                    {" · "}
                    <Link href={`/admin/orders/${r.orderId}`} className="underline-offset-4 hover:underline">
                      {r.orderNumber}
                    </Link>
                  </>
                ) : null}
              </p>
              {r.body ? <p className="whitespace-pre-line text-[15px]">{r.body}</p> : <p className="text-sm italic text-muted-foreground">Бичвэргүй</p>}
              {r.images.length ? (
                <div className="flex flex-wrap gap-2">
                  {r.images.map((src, i) => (
                    <a key={src} href={src} target="_blank" rel="noreferrer" className="block size-16 overflow-hidden rounded border">
                      {/* eslint-disable-next-line @next/next/no-img-element -- short-lived signed URLs */}
                      <img src={src} alt={`Зураг ${i + 1}`} className="size-full object-cover" loading="lazy" />
                    </a>
                  ))}
                </div>
              ) : null}
            </div>
            <div className="shrink-0">
              {r.status === "published" ? (
                <Button size="sm" variant="outline" disabled={pending} onClick={() => apply([r.id], "hidden")}>
                  Нуух
                </Button>
              ) : (
                <Button size="sm" disabled={pending} onClick={() => apply([r.id], "published")}>
                  Нийтлэх
                </Button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
