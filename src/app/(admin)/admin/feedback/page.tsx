import Link from "next/link";
import { Badge } from "@/components/ui/misc";
import {
  CUSTOM_REQUEST_TYPE_LABEL,
  isOneOf,
  REQUEST_STATUS_LABEL,
  REQUEST_STATUS_TONE,
  REQUEST_STATUSES,
  type CustomRequestType,
  type RequestStatus,
} from "@/features/admin/moderation/labels";
import { RequestStatusActions } from "@/features/admin/moderation/request-status-actions";
import { signCustomerUploads } from "@/features/admin/moderation/storage";
import { requireRole } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata = { title: "Санал хүсэлт" };

const TABS = ["feedback", "requests"] as const;
type Tab = (typeof TABS)[number];
const TAB_LABEL: Record<Tab, string> = { feedback: "Санал хүсэлт", requests: "Захиалгат / бөөний хүсэлт" };

type UploadedFile = { path: string; name?: string; size?: number; type?: string };

function href(tab: Tab, status?: RequestStatus) {
  const sp = new URLSearchParams();
  if (tab !== "feedback") sp.set("tab", tab);
  if (status) sp.set("status", status);
  const s = sp.toString();
  return s ? `/admin/feedback?${s}` : "/admin/feedback";
}

function Phone({ phone }: { phone: string | null }) {
  if (!phone) return <span className="text-muted-foreground">Утасгүй</span>;
  return (
    <a href={`tel:${phone}`} className="font-semibold underline underline-offset-4">
      {phone}
    </a>
  );
}

export default async function AdminFeedbackPage({ searchParams }: PageProps<"/admin/feedback">) {
  await requireRole(["operator", "super_admin"]);
  const sp = await searchParams;
  const tab: Tab = isOneOf(TABS, sp.tab) ? sp.tab : "feedback";
  const status = isOneOf(REQUEST_STATUSES, sp.status) ? sp.status : undefined;
  const supabase = await createClient();

  const [feedbackNew, requestsNew] = await Promise.all([
    supabase.from("feedback").select("id", { count: "exact", head: true }).eq("status", "new"),
    supabase.from("custom_requests").select("id", { count: "exact", head: true }).eq("status", "new"),
  ]);
  const newCount: Record<Tab, number> = { feedback: feedbackNew.count ?? 0, requests: requestsNew.count ?? 0 };

  let body: React.ReactNode;
  if (tab === "feedback") {
    let q = supabase.from("feedback").select("id, name, phone, message, status, created_at").order("created_at", { ascending: false }).limit(300);
    if (status) q = q.eq("status", status);
    const { data, error } = await q;
    if (error) console.error(error);
    body = data?.length ? (
      <ul className="divide-y rounded border">
        {data.map((f) => (
          <li key={f.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start">
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                <Badge tone={REQUEST_STATUS_TONE[f.status as RequestStatus]}>{REQUEST_STATUS_LABEL[f.status as RequestStatus]}</Badge>
                <span className="font-semibold">{f.name || "Нэргүй"}</span>
                <Phone phone={f.phone} />
                <span className="text-muted-foreground">{formatDateTime(f.created_at)}</span>
              </div>
              <p className="whitespace-pre-line text-[15px]">{f.message}</p>
            </div>
            <RequestStatusActions kind="feedback" id={f.id} status={f.status} />
          </li>
        ))}
      </ul>
    ) : (
      <p className="rounded border p-6 text-center text-muted-foreground">Санал хүсэлт алга</p>
    );
  } else {
    let q = supabase
      .from("custom_requests")
      .select("id, type, name, organization, phone, description, files, status, created_at")
      .order("created_at", { ascending: false })
      .limit(300);
    if (status) q = q.eq("status", status);
    const { data, error } = await q;
    if (error) console.error(error);
    const rows = data ?? [];
    const filesOf = (v: unknown): UploadedFile[] => (Array.isArray(v) ? v.filter((f): f is UploadedFile => typeof f?.path === "string") : []);
    const signed = await signCustomerUploads(rows.flatMap((r) => filesOf(r.files).map((f) => f.path)));
    body = rows.length ? (
      <ul className="divide-y rounded border">
        {rows.map((r) => {
          const files = filesOf(r.files);
          return (
            <li key={r.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start">
              <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                  <Badge tone={REQUEST_STATUS_TONE[r.status as RequestStatus]}>{REQUEST_STATUS_LABEL[r.status as RequestStatus]}</Badge>
                  <Badge tone="solid">{CUSTOM_REQUEST_TYPE_LABEL[r.type as CustomRequestType] ?? r.type}</Badge>
                  <span className="font-semibold">
                    {r.name}
                    {r.organization ? <span className="font-normal text-muted-foreground"> · {r.organization}</span> : null}
                  </span>
                  <Phone phone={r.phone} />
                  <span className="text-muted-foreground">{formatDateTime(r.created_at)}</span>
                </div>
                <p className="whitespace-pre-line text-[15px]">{r.description}</p>
                {files.length ? (
                  <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
                    {files.map((f, i) => {
                      const url = signed.get(f.path);
                      const label = f.name || `Файл ${i + 1}`;
                      return (
                        <li key={f.path}>
                          {url ? (
                            <a href={url} target="_blank" rel="noreferrer" className="underline underline-offset-4">
                              {label}
                            </a>
                          ) : (
                            <span className="text-muted-foreground">{label} (олдсонгүй)</span>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                ) : null}
              </div>
              <RequestStatusActions kind="custom_requests" id={r.id} status={r.status} />
            </li>
          );
        })}
      </ul>
    ) : (
      <p className="rounded border p-6 text-center text-muted-foreground">Хүсэлт алга</p>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-3xl font-bold">Санал хүсэлт</h1>
      <nav className="flex flex-wrap gap-1 border-b" aria-label="Төрөл">
        {TABS.map((t) => (
          <Link
            key={t}
            href={href(t, status)}
            aria-current={tab === t ? "page" : undefined}
            className={cn("-mb-px flex items-center gap-2 border-b-2 px-3 py-2 text-sm font-semibold", tab === t ? "border-foreground" : "border-transparent text-muted-foreground hover:text-foreground")}
          >
            {TAB_LABEL[t]}
            {newCount[t] ? <Badge tone="warning">{newCount[t]} шинэ</Badge> : null}
          </Link>
        ))}
      </nav>
      <nav className="flex flex-wrap gap-2" aria-label="Төлөв">
        {([undefined, ...REQUEST_STATUSES] as (RequestStatus | undefined)[]).map((s) => (
          <Link
            key={s ?? "all"}
            href={href(tab, s)}
            className={cn("rounded-full border px-3 py-1.5 text-sm", status === s ? "border-foreground bg-foreground text-background" : "border-border-strong")}
          >
            {s ? REQUEST_STATUS_LABEL[s] : "Бүгд"}
          </Link>
        ))}
      </nav>
      {body}
    </div>
  );
}
