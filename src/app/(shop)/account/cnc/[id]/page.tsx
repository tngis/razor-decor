import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge, Container } from "@/components/ui/misc";
import { canAccessCnc } from "@/features/orders/access";
import { getCncView } from "@/features/orders/queries";
import { CNC_FLOW, CNC_STATUS_LABEL } from "@/features/orders/status";
import { CncPay } from "@/features/payment/cnc-pay";
import { isSupabaseConfigured } from "@/lib/env";
import { formatDate, formatDateTime, formatMNT } from "@/lib/format";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "CNC захиалга", robots: { index: false } };

export default async function CncDetailPage({ params, searchParams }: PageProps<"/account/cnc/[id]">) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const t = typeof sp.t === "string" ? sp.t : "";
  if (!isSupabaseConfigured || !(await canAccessCnc(id, t))) notFound();
  const c = await getCncView(id);
  if (!c) notFound();
  const idx = CNC_FLOW.indexOf(c.status);
  const terminal = c.status === "rejected" || c.status === "quote_expired";

  return (
    <Container size="page" className="grid gap-10 py-8 md:py-10 lg:grid-cols-[1fr_340px]">
      <div className="flex flex-col gap-8">
        <div className="flex flex-col gap-2">
          <h1 className="text-[34px] font-bold">CNC {c.number}</h1>
          <div className="flex items-center gap-3">
            <Badge tone={terminal ? "danger" : "solid"}>{CNC_STATUS_LABEL[c.status]}</Badge>
            <span className="text-sm text-muted-foreground">{formatDateTime(c.createdAt)}</span>
          </div>
        </div>

        {c.status === "quoted" && c.quoteAmount ? (
          <section className="flex flex-col gap-4 rounded border-2 border-foreground p-6">
            <h2 className="text-2xl font-semibold">Үнийн санал</h2>
            <dl className="grid gap-2 text-[15px] sm:grid-cols-3">
              <div><dt className="text-muted-foreground">Дүн</dt><dd className="font-display text-3xl font-bold">{formatMNT(c.quoteAmount)}</dd></div>
              {c.quoteLeadDays ? <div><dt className="text-muted-foreground">Хийгдэх хугацаа</dt><dd className="text-lg font-semibold">{c.quoteLeadDays} ажлын өдөр</dd></div> : null}
              {c.quoteValidUntil ? <div><dt className="text-muted-foreground">Хүчинтэй</dt><dd className="text-lg font-semibold">{formatDate(c.quoteValidUntil)} хүртэл</dd></div> : null}
            </dl>
            {c.quoteNote ? <p className="text-[15px]">{c.quoteNote}</p> : null}
            <div className="flex flex-wrap items-start gap-3">
              <CncPay id={c.id} token={t} />
              <Link href="/contact" className="flex min-h-13 items-center px-2 font-semibold underline underline-offset-4">Асуулт асуух</Link>
            </div>
          </section>
        ) : null}
        {c.status === "quote_expired" ? <p className="rounded bg-muted p-5">Үнийн саналын хугацаа дууссан. Шинэ санал авах бол бидэнтэй холбогдоно уу.</p> : null}
        {c.status === "rejected" ? <p className="rounded bg-muted p-5">Уучлаарай, энэ хүсэлтийг хийх боломжгүй байна.{c.quoteNote ? ` ${c.quoteNote}` : ""}</p> : null}
        {c.status === "received" || c.status === "quoting" ? <p className="rounded bg-muted p-5">Үнийн санал 1 ажлын өдөрт SMS-ээр ирнэ.</p> : null}

        <section className="flex flex-col gap-3">
          <h2 className="text-xl font-semibold">Үзүүлэлт</h2>
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-[15px]">
            <dt className="text-muted-foreground">Материал</dt><dd>{c.material}</dd>
            {c.thicknessMm ? <><dt className="text-muted-foreground">Зузаан</dt><dd>{c.thicknessMm} мм</dd></> : null}
            {c.widthMm && c.heightMm ? <><dt className="text-muted-foreground">Хэмжээ</dt><dd>{c.widthMm} × {c.heightMm} мм</dd></> : null}
            <dt className="text-muted-foreground">Ширхэг</dt><dd>{c.quantity}</dd>
            {c.neededBy ? <><dt className="text-muted-foreground">Хэрэгтэй огноо</dt><dd>{formatDate(c.neededBy)}</dd></> : null}
            {c.files.length ? <><dt className="text-muted-foreground">Файл</dt><dd>{c.files.map((f) => f.name).join(", ")}</dd></> : null}
          </dl>
          {c.description ? <p className="whitespace-pre-line rounded bg-muted p-4 text-[15px]">{c.description}</p> : null}
        </section>
      </div>
      <aside className="h-fit rounded border p-6">
        <h2 className="mb-5 text-xl font-semibold">Явц</h2>
        <ol className="flex flex-col gap-4">
          {CNC_FLOW.map((s, i) => (
            <li key={s} className="flex items-center gap-3">
              <span className={cn("size-5 rounded-full border-2", i <= idx && !terminal ? "border-foreground bg-foreground" : "border-border-strong")} aria-hidden />
              <span className={cn(i > idx || terminal ? "text-muted-foreground" : "font-medium")}>{CNC_STATUS_LABEL[s]}</span>
            </li>
          ))}
        </ol>
      </aside>
    </Container>
  );
}
