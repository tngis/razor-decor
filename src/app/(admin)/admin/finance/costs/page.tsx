import { TZDate } from "@date-fns/tz";
import { format } from "date-fns";
import { ArrowLeft, Download, FileText, Repeat } from "lucide-react";
import Link from "next/link";
import { z } from "zod";
import { Badge } from "@/components/ui/misc";
import { CategoryManager } from "@/features/admin/finance/costs/category-manager";
import { CostDeleteButton } from "@/features/admin/finance/costs/cost-delete-button";
import { CostEditor } from "@/features/admin/finance/costs/cost-form";
import { COSTS_LIMIT, getCostCategories, listCosts } from "@/features/admin/finance/costs/queries";
import { PAYMENT_METHOD_LABEL } from "@/features/admin/finance/costs/schemas";
import { getProfitSummary } from "@/features/admin/finance/queries";
import { RangePicker } from "@/features/admin/finance/range-picker";
import { firstParam, rangeQuery, resolveRange } from "@/features/admin/finance/range";
import { requireRole } from "@/lib/auth";
import { UB_TZ, formatDate, formatMNT } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { DesktopTable, ListEmpty, MobileCard, MobileCards } from "@/features/admin/ui/responsive-list";
import { cn } from "@/lib/utils";

export const metadata = { title: "Зардал" };

/** Today's Ulaanbaatar calendar day, yyyy-MM-dd. */
function ubToday() {
  return format(new TZDate(Date.now(), UB_TZ), "yyyy-MM-dd");
}

function Kpi({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="flex flex-col gap-1 rounded border p-4">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="font-display text-2xl font-bold">{value}</span>
      {sub ? <span className="text-xs text-muted-foreground">{sub}</span> : null}
    </div>
  );
}

export default async function AdminCostsPage({ searchParams }: PageProps<"/admin/finance/costs">) {
  const profile = await requireRole(["operator", "super_admin"]);
  const isSuper = profile.role === "super_admin";
  const params = await searchParams;
  const range = resolveRange(params, "month");
  const catParam = firstParam(params.cat);
  const categoryId = z.guid().safeParse(catParam).success ? catParam : undefined;
  const today = ubToday();

  const supabase = await createClient();
  const [cats, costs, summary] = await Promise.all([
    getCostCategories(supabase),
    listCosts(supabase, range, { categoryId }),
    getProfitSummary(supabase, range),
  ]);
  const categories = cats.data;
  const byCategory = summary.data?.costsByCategory ?? [];
  const total = summary.data?.operatingCosts ?? byCategory.reduce((s, c) => s + c.amount, 0);
  const entryCount = byCategory.reduce((s, c) => s + c.count, 0);
  const maxCat = Math.max(1, ...byCategory.map((c) => c.amount));
  const listTotal = costs.data.reduce((s, c) => s + c.amount, 0);
  const recurringTotal = costs.data.filter((c) => c.isRecurring).reduce((s, c) => s + c.amount, 0);
  const days = Math.max(1, Math.round((range.end.getTime() - range.start.getTime()) / 86_400_000));

  const keep = { preset: range.preset, from: range.preset === "custom" ? range.from : undefined, to: range.preset === "custom" ? range.to : undefined };
  const catHref = (id?: string) =>
    `/admin/finance/costs?${new URLSearchParams(Object.entries({ ...keep, cat: id }).filter((e): e is [string, string] => Boolean(e[1]))).toString()}`;
  const csvHref = `/api/admin/costs?${rangeQuery(range)}${categoryId ? `&cat=${categoryId}` : ""}`;
  const editorCategories = categories.map((c) => ({ id: c.id, name: c.name, isActive: c.isActive }));
  const error = cats.error ?? costs.error;

  return (
    <div className="flex flex-col gap-6">
      <Link href="/admin/finance" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Санхүү
      </Link>
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">Зардал</h1>
          <p className="text-sm text-muted-foreground">
            {range.from.replaceAll("-", ".")} – {range.to.replaceAll("-", ".")} · Үйл ажиллагааны зардал, ашгийн тооцоонд орно
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/finance/costs/unit" className="inline-flex h-9 items-center rounded border-[1.5px] border-foreground px-3 text-sm font-semibold hover:bg-muted">
            Барааны өртөг
          </Link>
          <a href={csvHref} className="inline-flex h-9 items-center gap-2 rounded border-[1.5px] border-foreground px-3 text-sm font-semibold hover:bg-muted">
            <Download className="size-4" /> CSV
          </a>
          {categories.length ? <CostEditor categories={editorCategories} defaultDate={today} /> : null}
        </div>
      </div>
      <RangePicker basePath="/admin/finance/costs" range={range} keep={{ cat: categoryId }} />

      {error ? <p className="rounded border border-danger p-4 text-danger">{error}</p> : null}

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Үзүүлэлт">
        <Kpi label="Нийт зардал" value={formatMNT(total)} sub={`${entryCount} бичилт`} />
        <Kpi label="Өдрийн дундаж" value={formatMNT(Math.round(total / days))} sub={`${days} хоног`} />
        <Kpi label="Хамгийн их ангилал" value={byCategory[0]?.name ?? "—"} sub={byCategory[0] ? formatMNT(byCategory[0].amount) : undefined} />
        <Kpi label="Давтагддаг зардал" value={formatMNT(recurringTotal)} sub={categoryId ? "Сонгосон ангилалд" : "Түрээс, цалин г.м."} />
      </section>

      {byCategory.length ? (
        <section className="flex flex-col gap-3 rounded border p-4">
          <h2 className="text-lg font-semibold">Ангиллаар</h2>
          <ul className="flex flex-col gap-2">
            {byCategory.map((c) => (
              <li key={c.categoryId}>
                <Link href={catHref(categoryId === c.categoryId ? undefined : c.categoryId)} className="grid grid-cols-[10rem_minmax(0,1fr)_8rem] items-center gap-3 text-sm hover:underline sm:grid-cols-[14rem_minmax(0,1fr)_9rem]">
                  <span className={cn("truncate", categoryId === c.categoryId && "font-semibold")}>{c.name}</span>
                  <span className="h-2.5 rounded bg-muted">
                    <span className="block h-full rounded bg-foreground" style={{ width: `${Math.max(2, (c.amount / maxCat) * 100)}%` }} />
                  </span>
                  <span className="text-right tabular-nums">
                    {formatMNT(c.amount)} <span className="text-xs text-muted-foreground">· {total ? Math.round((c.amount / total) * 100) : 0}%</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-lg font-semibold">Зардлын бичилтүүд</h2>
          <span className="text-sm text-muted-foreground">
            {costs.count} бичилт · {formatMNT(listTotal)}
            {costs.count > COSTS_LIMIT ? ` · эхний ${COSTS_LIMIT}-г харуулж байна` : ""}
          </span>
        </div>
        <nav className="flex flex-wrap gap-2" aria-label="Ангилал">
          {[undefined, ...categories].map((c) => (
            <Link
              key={c?.id ?? "all"}
              href={catHref(c?.id)}
              className={cn("rounded-full border px-3 py-1.5 text-sm", categoryId === c?.id ? "border-foreground bg-foreground text-background" : "border-border-strong", c && !c.isActive && "opacity-60")}
            >
              {c ? c.name : "Бүгд"}
            </Link>
          ))}
        </nav>
        <DesktopTable>
          <table className="w-full text-sm">
            <thead className="bg-muted text-left">
              <tr>
                {["Огноо", "Ангилал", "Тайлбар", "Нийлүүлэгч", "Төлбөр", "Дүн", "Баримт", ""].map((h, i) => (
                  <th key={i} className={cn("whitespace-nowrap px-4 py-3 font-semibold", h === "Дүн" && "text-right")}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y">
              {costs.data.map((c) => (
                <tr key={c.id} className="hover:bg-muted/50">
                  <td className="whitespace-nowrap px-4 py-3">{c.date.replaceAll("-", ".")}</td>
                  <td className="whitespace-nowrap px-4 py-3">
                    {c.categoryName}
                    {c.isRecurring ? (
                      <Badge tone="neutral" className="ml-2" title="Давтагддаг">
                        <Repeat className="size-3" />
                      </Badge>
                    ) : null}
                  </td>
                  <td className="max-w-xs px-4 py-3">
                    <span className="line-clamp-2">{c.description ?? "—"}</span>
                    <span className="text-xs text-muted-foreground">
                      {c.createdByName ? `${c.createdByName} · ` : ""}
                      {formatDate(c.createdAt, "MM.dd HH:mm")}
                    </span>
                  </td>
                  <td className="px-4 py-3">{c.vendor ?? "—"}</td>
                  <td className="whitespace-nowrap px-4 py-3">{PAYMENT_METHOD_LABEL[c.paymentMethod] ?? c.paymentMethod}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-right font-semibold tabular-nums">{formatMNT(c.amount)}</td>
                  <td className="px-4 py-3">
                    {c.receiptPath ? (
                      <a href={`/api/admin/costs/receipt/${c.id}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 underline">
                        <FileText className="size-4" /> Харах
                      </a>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-2 py-2">
                    <div className="flex items-center justify-end gap-1">
                      <CostEditor
                        categories={editorCategories}
                        defaultDate={today}
                        initial={{
                          id: c.id,
                          date: c.date,
                          categoryId: c.categoryId,
                          amount: c.amount,
                          description: c.description ?? "",
                          vendor: c.vendor ?? "",
                          paymentMethod: c.paymentMethod,
                          isRecurring: c.isRecurring,
                          receiptPath: c.receiptPath ?? "",
                        }}
                      />
                      <CostDeleteButton id={c.id} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </DesktopTable>
        <MobileCards label="Зардлын бичилтүүд">
          {costs.data.map((c) => (
            <MobileCard key={c.id}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 font-semibold">
                    {c.categoryName}
                    {c.isRecurring ? <Repeat className="size-3.5 text-muted-foreground" aria-label="Давтагддаг" /> : null}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {c.date.replaceAll("-", ".")} · {PAYMENT_METHOD_LABEL[c.paymentMethod] ?? c.paymentMethod}
                    {c.vendor ? ` · ${c.vendor}` : ""}
                  </p>
                </div>
                <span className="shrink-0 font-semibold tabular-nums">{formatMNT(c.amount)}</span>
              </div>
              {c.description ? <p className="line-clamp-3 text-muted-foreground">{c.description}</p> : null}
              <div className="flex items-center gap-2 border-t pt-3">
                {c.receiptPath ? (
                  <a href={`/api/admin/costs/receipt/${c.id}`} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-1 underline">
                    <FileText className="size-4" /> Баримт
                  </a>
                ) : (
                  <span className="text-xs text-muted-foreground">Баримтгүй</span>
                )}
                <div className="ml-auto flex items-center gap-1">
                  <CostEditor
                    categories={editorCategories}
                    defaultDate={today}
                    initial={{
                      id: c.id,
                      date: c.date,
                      categoryId: c.categoryId,
                      amount: c.amount,
                      description: c.description ?? "",
                      vendor: c.vendor ?? "",
                      paymentMethod: c.paymentMethod,
                      isRecurring: c.isRecurring,
                      receiptPath: c.receiptPath ?? "",
                    }}
                  />
                  <CostDeleteButton id={c.id} />
                </div>
              </div>
            </MobileCard>
          ))}
        </MobileCards>
        {!costs.data.length && !error ? <ListEmpty>Энэ хугацаанд зардал бүртгэгдээгүй байна</ListEmpty> : null}
      </section>

      {isSuper && !cats.error ? (
        <details className="rounded border p-4">
          <summary className="cursor-pointer text-lg font-semibold">Зардлын ангилал</summary>
          <p className="mt-1 text-sm text-muted-foreground">Идэвхгүй ангилал шинэ зардалд сонгогдохгүй, хуучин бичилтүүд хэвээр үлдэнэ.</p>
          <div className="mt-4">
            <CategoryManager categories={categories} />
          </div>
        </details>
      ) : null}
    </div>
  );
}
