import { CalendarDays, FileText, MessageSquarePlus, Phone } from "lucide-react";
import Link from "next/link";
import { firstParam } from "@/features/admin/finance/range";
import { likeTerm } from "@/features/admin/like-term";
import {
  CUSTOM_REQUEST_TYPE_LABEL,
  REQUEST_STATUSES,
  REQUEST_STATUS_LABEL,
  REQUEST_STATUS_TONE,
  isOneOf,
  type CustomRequestType,
  type RequestStatus,
} from "@/features/admin/moderation/labels";
import { RequestStatusActions } from "@/features/admin/moderation/request-status-actions";
import { signCustomerUploads } from "@/features/admin/moderation/storage";
import { Badge } from "@/features/admin/ui/badge";
import { Button } from "@/features/admin/ui/button";
import { Card } from "@/features/admin/ui/card";
import { EmptyState } from "@/features/admin/ui/empty-state";
import { FilterChip, FilterPanel } from "@/features/admin/ui/filter-chip";
import { FilterSegment } from "@/features/admin/ui/filter-segment";
import { InfoChip } from "@/features/admin/ui/info-chip";
import { PageHeader } from "@/features/admin/ui/page-header";
import { Pager, leaveEmptyPage, makeHref } from "@/features/admin/ui/pager";
import { SearchField } from "@/features/admin/ui/search-field";
import { SegmentedNav } from "@/features/admin/ui/segmented-nav";
import { requireRole } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Санал хүсэлт" };

const PER_PAGE = 30;

const TABS = ["feedback", "requests"] as const;
type Tab = (typeof TABS)[number];
const TAB_LABEL: Record<Tab, string> = { feedback: "Санал хүсэлт", requests: "Захиалгат, бөөний" };

type UploadedFile = { path: string; name?: string };

/** Both kinds of message, as one card. */
type Item = {
  id: string;
  name: string;
  organization: string | null;
  phone: string | null;
  text: string;
  type: CustomRequestType | null;
  files: UploadedFile[];
  status: RequestStatus;
  createdAt: string;
};

async function listItems(tab: Tab, status: RequestStatus | undefined, q: string, page: number) {
  const db = await createClient();
  const range = [page * PER_PAGE, (page + 1) * PER_PAGE - 1] as const;
  const term = likeTerm(q);
  if (tab === "feedback") {
    let query = db.from("feedback").select("id, name, phone, message, status, created_at", { count: "exact" });
    if (status) query = query.eq("status", status);
    if (term) query = query.or(`name.ilike.%${term}%,phone.ilike.%${term}%,message.ilike.%${term}%`);
    const { data, count, error } = await query.order("created_at", { ascending: false }).range(...range);
    const items: Item[] = (data ?? []).map((f) => ({
      id: f.id,
      name: f.name || "Нэргүй",
      organization: null,
      phone: f.phone,
      text: f.message,
      type: null,
      files: [],
      status: f.status as RequestStatus,
      createdAt: f.created_at,
    }));
    return { items, total: count ?? 0, error };
  }
  let query = db.from("custom_requests").select("id, type, name, organization, phone, description, files, status, created_at", { count: "exact" });
  if (status) query = query.eq("status", status);
  if (term) query = query.or(`name.ilike.%${term}%,organization.ilike.%${term}%,phone.ilike.%${term}%,description.ilike.%${term}%`);
  const { data, count, error } = await query.order("created_at", { ascending: false }).range(...range);
  const items: Item[] = (data ?? []).map((r) => ({
    id: r.id,
    name: r.name,
    organization: r.organization,
    phone: r.phone,
    text: r.description,
    type: r.type as CustomRequestType,
    files: Array.isArray(r.files) ? r.files.filter((f): f is UploadedFile => typeof (f as UploadedFile | null)?.path === "string") : [],
    status: r.status as RequestStatus,
    createdAt: r.created_at,
  }));
  return { items, total: count ?? 0, error };
}

async function countNew(table: "feedback" | "custom_requests") {
  const db = await createClient();
  const { count } = await db.from(table).select("id", { count: "exact", head: true }).eq("status", "new");
  return count ?? 0;
}

export default async function AdminFeedbackPage({ searchParams }: PageProps<"/admin/feedback">) {
  await requireRole(["operator", "super_admin"]);
  const sp = await searchParams;
  const tab: Tab = isOneOf(TABS, sp.tab) ? sp.tab : "feedback";
  const status = isOneOf(REQUEST_STATUSES, sp.status) ? sp.status : undefined;
  const q = (firstParam(sp.q) ?? "").trim().slice(0, 60);
  const page = Math.max(0, (Number.parseInt(firstParam(sp.page) ?? "", 10) || 1) - 1);

  const [{ items, total, error }, newFeedback, newRequests] = await Promise.all([listItems(tab, status, q, page), countNew("feedback"), countNew("custom_requests")]);
  if (error) console.error("AdminFeedbackPage", error);
  const waiting: Record<Tab, number> = { feedback: newFeedback, requests: newRequests };
  const files = await signCustomerUploads(items.flatMap((i) => i.files.map((f) => f.path)));

  const base = { tab: tab === "feedback" ? "" : tab };
  const href = makeHref("/admin/feedback", { ...base, status, q });
  const filtered = !!status || !!q;
  leaveEmptyPage(page, items, error, href());

  return (
    <div className="space-y-6">
      <PageHeader title="Санал хүсэлт" count={total} description="Сайтаар ирсэн санал, захиалгат хэмжээ, бөөний үнийн хүсэлт. Хаалтан доторх тоо нь хараахан холбогдоогүй нь." />

      <SegmentedNav
        label="Хүсэлтийн төрөл"
        tabs={TABS.map((t) => ({ label: TAB_LABEL[t], href: makeHref("/admin/feedback", { tab: t === "feedback" ? "" : t })({}), active: t === tab, count: waiting[t] }))}
      />

      <FilterPanel>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <FilterSegment label="Төлвөөр шүүх">
            <FilterChip variant="segment" label="Бүгд" href={href({ status: "" })} active={!status} />
            {REQUEST_STATUSES.map((s) => (
              <FilterChip key={s} variant="segment" label={REQUEST_STATUS_LABEL[s]} count={(s === "new" && waiting[tab]) || undefined} href={href({ status: s })} active={status === s} />
            ))}
          </FilterSegment>
          <SearchField label="Хайлт: нэр, утас, агуулга" placeholder="Нэр / утас / агуулга" button />
        </div>
      </FilterPanel>

      {error ? (
        <Card role="alert" className="p-5 text-sm text-danger">
          Хүсэлтүүдийг уншиж чадсангүй. Хуудсаа шинэчилнэ үү.
        </Card>
      ) : items.length === 0 ? (
        <EmptyState
          icon={MessageSquarePlus}
          title={filtered ? "Тохирох хүсэлт алга" : tab === "feedback" ? "Санал хүсэлт алга" : "Захиалгат, бөөний хүсэлт алга"}
          description={filtered ? "Шүүлтүүрээ өөрчилж эсвэл цэвэрлээд дахин үзнэ үү." : "Сайтаар ирмэгц энд харагдана."}
          action={
            filtered ? (
              <Button variant="secondary" size="sm" asChild>
                <Link href={makeHref("/admin/feedback", base)({})}>Бүх хүсэлт харах</Link>
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <ul className="space-y-3">
            {items.map((i) => (
              <li key={i.id}>
                <Card className="space-y-3 p-4 sm:p-5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 space-y-1">
                      <p className="font-medium">
                        {i.name}
                        {i.organization ? <span className="font-normal text-muted-foreground"> · {i.organization}</span> : null}
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5 text-sm">
                        {i.phone ? (
                          <a href={`tel:${i.phone}`} className="inline-flex min-h-6 items-center gap-1 tabular-nums underline-offset-4 hover:underline">
                            <Phone className="size-3.5 text-muted-foreground" aria-hidden />
                            {i.phone}
                          </a>
                        ) : (
                          <span className="text-muted-foreground">Утасгүй</span>
                        )}
                        <InfoChip icon={CalendarDays}>{formatDateTime(i.createdAt)}</InfoChip>
                      </div>
                    </div>
                    <span className="flex flex-wrap gap-1.5">
                      {i.type ? <Badge>{CUSTOM_REQUEST_TYPE_LABEL[i.type] ?? i.type}</Badge> : null}
                      <Badge tone={REQUEST_STATUS_TONE[i.status]}>{REQUEST_STATUS_LABEL[i.status]}</Badge>
                    </span>
                  </div>

                  <p className="whitespace-pre-line text-sm/relaxed wrap-anywhere">{i.text}</p>

                  {i.files.length ? (
                    <ul className="flex flex-wrap gap-2">
                      {i.files.map((f, n) => {
                        const url = files.get(f.path);
                        const name = f.name || `Файл ${n + 1}`;
                        const chip = "inline-flex min-h-9 max-w-full items-center gap-1.5 rounded-md bg-secondary px-3 text-sm";
                        return (
                          <li key={f.path} className="max-w-full">
                            {url ? (
                              <a href={url} target="_blank" rel="noreferrer" className={`${chip} transition-colors hover:bg-accent`}>
                                <FileText className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                                <span className="truncate">{name}</span>
                              </a>
                            ) : (
                              <span className={`${chip} text-muted-foreground`}>{name}: нээж чадсангүй</span>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  ) : null}

                  <div className="pt-1">
                    <RequestStatusActions key={i.status} kind={tab === "feedback" ? "feedback" : "custom_requests"} id={i.id} status={i.status} who={i.name} />
                  </div>
                </Card>
              </li>
            ))}
          </ul>
          <Pager page={page} perPage={PER_PAGE} total={total} href={(p) => href({ page: p > 0 ? String(p + 1) : "" })} />
        </>
      )}
    </div>
  );
}
