import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/misc";
import { CUSTOMER_SORTS, ROLE_LABEL, ROLE_TONE, ROLES, formatPoints, type CustomerSort } from "@/features/admin/customers/labels";
import { Pager } from "@/features/admin/customers/pager";
import { CUSTOMERS_PER_PAGE, getCustomers } from "@/features/admin/customers/queries";
import { requireRole } from "@/lib/auth";
import { formatDate, formatMNT } from "@/lib/format";
import { CardStats, DesktopTable, ListEmpty, MobileCard, MobileCards } from "@/features/admin/ui/responsive-list";
import type { Role } from "@/types/domain";

export const metadata = { title: "Харилцагч" };

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function AdminCustomersPage({ searchParams }: PageProps<"/admin/customers">) {
  await requireRole(["operator", "super_admin"]);
  const sp = await searchParams;
  const q = (one(sp.q) ?? "").trim().slice(0, 100);
  const roleParam = one(sp.role);
  const role = ROLES.includes(roleParam as Role) ? (roleParam as Role) : undefined;
  const sortParam = one(sp.sort);
  const sort: CustomerSort = sortParam && sortParam in CUSTOMER_SORTS ? (sortParam as CustomerSort) : "recent";
  const page = Math.max(0, (Number.parseInt(one(sp.page) ?? "1", 10) || 1) - 1);

  const { rows, total, error } = await getCustomers({ q, role, sort, page });

  const href = (p: number) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (role) params.set("role", role);
    if (sort !== "recent") params.set("sort", sort);
    if (p > 0) params.set("page", String(p + 1));
    const s = params.toString();
    return s ? `/admin/customers?${s}` : "/admin/customers";
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-baseline gap-3">
        <h1 className="text-3xl font-bold">Харилцагч</h1>
        <span className="text-muted-foreground">{total} бүртгэл</span>
      </div>

      <form method="get" action="/admin/customers" className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-end sm:gap-3">
        <Input name="q" defaultValue={q} placeholder="Утас, нэр, имэйлээр хайх" className="col-span-2 sm:max-w-xs" aria-label="Харилцагч хайх" />
        <Select name="role" defaultValue={role ?? ""} className="sm:w-44" aria-label="Эрх">
          <option value="">Бүх эрх</option>
          {ROLES.map((r) => (
            <option key={r} value={r}>{ROLE_LABEL[r]}</option>
          ))}
        </Select>
        <Select name="sort" defaultValue={sort} className="sm:w-56" aria-label="Эрэмбэ">
          {(Object.keys(CUSTOMER_SORTS) as CustomerSort[]).map((s) => (
            <option key={s} value={s}>{CUSTOMER_SORTS[s]}</option>
          ))}
        </Select>
        <Button type="submit">Шүүх</Button>
        {q || role || sort !== "recent" ? (
          <Link href="/admin/customers" className="flex min-h-11 items-center text-sm underline underline-offset-4">Цэвэрлэх</Link>
        ) : null}
      </form>

      {error ? <p role="alert" className="rounded bg-danger/10 p-4 text-sm text-danger">Ачаалж чадсангүй: {error}</p> : null}

      <DesktopTable>
        <table className="w-full text-sm">
          <thead className="bg-muted text-left">
            <tr>
              <th className="whitespace-nowrap px-4 py-3 font-semibold">Харилцагч</th>
              <th className="whitespace-nowrap px-4 py-3 font-semibold">Эрх</th>
              <th className="whitespace-nowrap px-4 py-3 text-right font-semibold">Захиалга</th>
              <th className="whitespace-nowrap px-4 py-3 text-right font-semibold">Нийт худалдан авалт</th>
              <th className="whitespace-nowrap px-4 py-3 text-right font-semibold">Оноо</th>
              <th className="whitespace-nowrap px-4 py-3 font-semibold">Сүүлийн захиалга</th>
              <th className="whitespace-nowrap px-4 py-3 font-semibold">Бүртгүүлсэн</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {rows.map((c) => (
              <tr key={c.id} className="hover:bg-muted/50">
                <td className="whitespace-nowrap px-4 py-3">
                  <Link href={`/admin/customers/${c.id}`} className="font-semibold underline-offset-4 hover:underline">
                    {c.fullName || "Нэргүй"}
                  </Link>
                  <span className="text-muted-foreground"> · {c.phone ?? "—"}</span>
                  {c.email ? <div className="text-xs text-muted-foreground">{c.email}</div> : null}
                </td>
                <td className="whitespace-nowrap px-4 py-3"><Badge tone={ROLE_TONE[c.role]}>{ROLE_LABEL[c.role]}</Badge></td>
                <td className="whitespace-nowrap px-4 py-3 text-right">
                  {c.orderCount}
                  {c.orderCount !== c.paidOrderCount ? <span className="text-muted-foreground"> ({c.paidOrderCount} төлсөн)</span> : null}
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-right font-semibold">{formatMNT(c.paidTotal)}</td>
                <td className="whitespace-nowrap px-4 py-3 text-right">{formatPoints(c.pointsBalance)}</td>
                <td className="whitespace-nowrap px-4 py-3">{c.lastOrderAt ? formatDate(c.lastOrderAt) : "—"}</td>
                <td className="whitespace-nowrap px-4 py-3">{formatDate(c.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </DesktopTable>

      <MobileCards label="Харилцагчийн жагсаалт">
        {rows.map((c) => (
          <MobileCard key={c.id}>
            <Link href={`/admin/customers/${c.id}`} className="flex flex-col gap-3">
              <span className="flex items-start justify-between gap-3">
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{c.fullName || "Нэргүй"}</span>
                  <span className="block text-muted-foreground">{c.phone ?? "—"}</span>
                  {c.email ? <span className="block truncate text-xs text-muted-foreground">{c.email}</span> : null}
                </span>
                <Badge tone={ROLE_TONE[c.role]} className="shrink-0">{ROLE_LABEL[c.role]}</Badge>
              </span>
              <CardStats
                items={[
                  { label: "Захиалга", value: c.orderCount !== c.paidOrderCount ? `${c.orderCount} (${c.paidOrderCount} төлсөн)` : c.orderCount },
                  { label: "Худалдан авалт", value: <span className="font-semibold">{formatMNT(c.paidTotal)}</span> },
                  { label: "Оноо", value: formatPoints(c.pointsBalance) },
                ]}
              />
              <span className="text-xs text-muted-foreground">
                Сүүлийн захиалга {c.lastOrderAt ? formatDate(c.lastOrderAt) : "—"} · Бүртгүүлсэн {formatDate(c.createdAt)}
              </span>
            </Link>
          </MobileCard>
        ))}
      </MobileCards>
      {!rows.length && !error ? <ListEmpty>{q || role ? "Хайлтад тохирох харилцагч алга" : "Харилцагч алга"}</ListEmpty> : null}

      <Pager page={page} perPage={CUSTOMERS_PER_PAGE} total={total} href={href} />
    </div>
  );
}
