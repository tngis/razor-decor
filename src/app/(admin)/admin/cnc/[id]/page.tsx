import { Download, FileText, Phone } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CncControl } from "@/features/admin/cnc/cnc-control";
import { signCustomerUploads } from "@/features/admin/moderation/storage";
import { CNC_TONE } from "@/features/admin/orders/status-tone";
import { BackLink } from "@/features/admin/ui/back-link";
import { Card } from "@/features/admin/ui/card";
import { ContactRow, ContactRows, DetailColumns, DetailHeader, Fact, StatusHistory, SumRow } from "@/features/admin/ui/detail";
import { getCncView } from "@/features/orders/queries";
import { CNC_STATUS_LABEL } from "@/features/orders/status";
import { requireRole } from "@/lib/auth";
import { formatDate, formatMNT } from "@/lib/format";

export async function generateMetadata({ params }: PageProps<"/admin/cnc/[id]">) {
  return { title: `CNC хүсэлт · ${(await params).id.slice(0, 8)}` };
}

const fileSize = (bytes: number) => (bytes >= 1_048_576 ? `${(bytes / 1_048_576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

export default async function AdminCncDetail({ params }: PageProps<"/admin/cnc/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  await requireRole(["operator", "super_admin"]);
  const c = await getCncView(id);
  if (!c) notFound();
  const links = await signCustomerUploads(c.files.map((f) => f.path));

  return (
    <div className="space-y-6">
      <BackLink href="/admin/cnc">CNC хүсэлтүүд</BackLink>

      <DetailHeader title={c.number} tone={CNC_TONE[c.status]} status={CNC_STATUS_LABEL[c.status]} badges={[!c.userId && "Зочин"]}>
        <Fact label="Илгээсэн">
          <span className="tabular-nums">{formatDate(c.createdAt, "yyyy.MM.dd · HH:mm")}</span>
        </Fact>
        <Fact label="Хэрэгтэй огноо">
          <span className="font-semibold tabular-nums">{c.neededBy ? formatDate(c.neededBy) : "—"}</span>
        </Fact>
      </DetailHeader>

      <DetailColumns
        main={
          <>
            <Card className="space-y-4 p-5 text-sm max-lg:order-1">
              <h2 className="font-medium">Хүсэлт</h2>
              <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <Fact label="Материал">{c.material}</Fact>
                <Fact label="Зузаан">{c.thicknessMm ? `${c.thicknessMm} мм` : "—"}</Fact>
                <Fact label="Хэмжээ">{c.widthMm && c.heightMm ? `${c.widthMm} × ${c.heightMm} мм` : "—"}</Fact>
                <Fact label="Ширхэг">{c.quantity}</Fact>
              </dl>
              {c.description ? <p className="whitespace-pre-line rounded-md bg-secondary px-4 py-3 wrap-anywhere">{c.description}</p> : null}
              {c.files.length ? (
                <div className="space-y-2">
                  <h3 className="text-xs text-muted-foreground">Файл ({c.files.length})</h3>
                  <ul className="space-y-1.5">
                    {c.files.map((f) => {
                      const url = links.get(f.path);
                      const about = (
                        <>
                          <FileText className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                          <span className="min-w-0 flex-1 truncate">{f.name}</span>
                          <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{url ? fileSize(f.size) : "Нээж чадсангүй"}</span>
                        </>
                      );
                      return (
                        <li key={f.path}>
                          {url ? (
                            <a href={url} target="_blank" rel="noreferrer" className="flex min-h-11 items-center gap-3 rounded-md bg-secondary px-3 transition-colors hover:bg-accent">
                              {about}
                              <Download className="size-4 shrink-0" aria-hidden />
                            </a>
                          ) : (
                            <span className="flex min-h-11 items-center gap-3 rounded-md bg-secondary px-3 text-muted-foreground">{about}</span>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ) : null}
            </Card>

            <Card className="p-5 text-sm max-lg:order-2">
              <h2 className="font-medium">Харилцагч</h2>
              <p className="mt-1 text-muted-foreground">{c.customerName}</p>
              <ContactRows>
                <ContactRow icon={Phone} label="Утас" copy={c.phone}>
                  <a href={`tel:${c.phone}`} className="tabular-nums underline-offset-4 hover:underline">
                    {c.phone}
                  </a>
                </ContactRow>
              </ContactRows>
              {c.userId ? (
                <Link href={`/admin/customers/${c.userId}`} className="mt-4 inline-block underline-offset-4 hover:underline">
                  Бүртгэлтэй харилцагчийн хуудас →
                </Link>
              ) : null}
            </Card>

            <StatusHistory events={c.events.map((e) => ({ label: CNC_STATUS_LABEL[e.status], note: e.note, at: e.createdAt }))} className="max-lg:order-5" />
          </>
        }
        aside={
          <>
            {c.quoteAmount ? (
              <Card className="space-y-3 p-5 text-sm max-lg:order-3">
                <h2 className="font-medium">Үнийн санал</h2>
                <div className="flex justify-between gap-3 font-semibold">
                  <span>Дүн</span>
                  <span className="tabular-nums">{formatMNT(c.quoteAmount)}</span>
                </div>
                {c.quoteLeadDays ? <SumRow label="Хийгдэх хугацаа" value={`${c.quoteLeadDays} ажлын өдөр`} /> : null}
                {c.quoteValidUntil ? <SumRow label="Хүчинтэй" value={`${formatDate(c.quoteValidUntil)} хүртэл`} /> : null}
                {c.quoteNote ? <p className="whitespace-pre-line text-muted-foreground">{c.quoteNote}</p> : null}
              </Card>
            ) : null}
            <Card className="space-y-3 p-5 max-lg:order-4">
              <h2 className="font-medium">Үйлдэл</h2>
              <CncControl key={c.status} id={c.id} status={c.status} />
            </Card>
          </>
        }
      />
    </div>
  );
}
