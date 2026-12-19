import { notFound } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/misc";
import { advanceCnc, sendCncQuote } from "@/features/admin/actions";
import { getCncView } from "@/features/orders/queries";
import { CNC_STATUS_LABEL } from "@/features/orders/status";
import { formatDate, formatDateTime, formatMNT } from "@/lib/format";
import { createAdminClient } from "@/lib/supabase/admin";

export default async function AdminCncDetail({ params }: PageProps<"/admin/cnc/[id]">) {
  const { id } = await params;
  const c = await getCncView(id);
  if (!c) notFound();
  const signed = c.files.length
    ? (await createAdminClient().storage.from("customer-uploads").createSignedUrls(c.files.map((f) => f.path), 3600)).data ?? []
    : [];
  const canQuote = ["received", "quoting", "quote_expired"].includes(c.status);
  const next = { received: "quoting", paid: "in_production", in_production: "ready", ready: "handed_over" } as const;
  const nextStatus = next[c.status as keyof typeof next];

  return (
    <div className="grid gap-8 xl:grid-cols-[1fr_380px]">
      <div className="flex flex-col gap-6">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-3xl font-bold">CNC {c.number}</h1>
          <Badge tone="solid">{CNC_STATUS_LABEL[c.status]}</Badge>
        </div>
        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-[15px]">
          <dt className="text-muted-foreground">Харилцагч</dt><dd>{c.customerName} · {c.phone}</dd>
          <dt className="text-muted-foreground">Илгээсэн</dt><dd>{formatDateTime(c.createdAt)}</dd>
          <dt className="text-muted-foreground">Материал</dt><dd>{c.material}{c.thicknessMm ? `, ${c.thicknessMm} мм` : ""}</dd>
          <dt className="text-muted-foreground">Хэмжээ</dt><dd>{c.widthMm && c.heightMm ? `${c.widthMm} × ${c.heightMm} мм` : "—"}</dd>
          <dt className="text-muted-foreground">Ширхэг</dt><dd>{c.quantity}</dd>
          <dt className="text-muted-foreground">Хэрэгтэй огноо</dt><dd>{c.neededBy ? formatDate(c.neededBy) : "—"}</dd>
          {c.quoteAmount ? <><dt className="text-muted-foreground">Санал</dt><dd>{formatMNT(c.quoteAmount)} · {c.quoteLeadDays} өдөр</dd></> : null}
        </dl>
        {c.description ? <p className="whitespace-pre-line rounded bg-muted p-4">{c.description}</p> : null}
        {signed.length ? (
          <ul className="flex flex-col gap-2">
            {signed.map((s, i) => (
              <li key={s.path ?? i}>
                <a href={s.signedUrl ?? undefined} target="_blank" rel="noreferrer" className="underline">{c.files[i]?.name}</a>
              </li>
            ))}
          </ul>
        ) : null}
        {nextStatus ? (
          <form action={async () => { "use server"; await advanceCnc(id, nextStatus); }}>
            <Button type="submit">→ {CNC_STATUS_LABEL[nextStatus]}</Button>
          </form>
        ) : null}
      </div>
      {canQuote ? (
        <form action={sendCncQuote} className="flex h-fit flex-col gap-4 rounded border p-5">
          <h2 className="text-xl font-semibold">Үнийн санал илгээх</h2>
          <input type="hidden" name="id" value={c.id} />
          <Field label="Дүн (₮)" htmlFor="amount"><Input id="amount" name="amount" inputMode="numeric" required /></Field>
          <Field label="Хийгдэх хугацаа (ажлын өдөр)" htmlFor="leadDays"><Input id="leadDays" name="leadDays" inputMode="numeric" required /></Field>
          <Field label="Хүчинтэй хоног" htmlFor="validDays"><Input id="validDays" name="validDays" inputMode="numeric" defaultValue={7} /></Field>
          <Field label="Тэмдэглэл" htmlFor="note"><Textarea id="note" name="note" rows={3} /></Field>
          <Button type="submit">Илгээх (SMS)</Button>
        </form>
      ) : null}
    </div>
  );
}
