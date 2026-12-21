import { X } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { OrdersTable } from "@/features/admin/orders-table";
import {
  ADMIN_ORDER_TABS,
  DATE_PRESETS,
  PAGE_SIZE,
  adminOrderCounts,
  listAdminOrders,
  parseAdminOrderFilters,
  type AdminOrderFilters,
  type AdminOrderSort,
} from "@/features/admin/orders/queries";
import { formatDayChip } from "@/lib/delivery";
import { cn } from "@/lib/utils";

export const metadata = { title: "Захиалга" };

/** Builds /admin/orders?… keeping every current filter, so filters survive paging and sharing. */
function hrefWith(f: AdminOrderFilters, patch: Partial<Record<keyof AdminOrderFilters, string | number | null>>) {
  const base: Record<string, string> = {
    status: f.tab === "all" ? "" : f.tab,
    q: f.q,
    range: f.range,
    from: f.from,
    to: f.to,
    deliver: f.deliver,
    sort: f.sort,
    dir: f.dir,
    page: f.page > 1 ? String(f.page) : "",
  };
  const map: Record<string, string> = { tab: "status" };
  for (const [k, v] of Object.entries(patch)) base[map[k] ?? k] = v == null ? "" : String(v);
  const qs = new URLSearchParams(Object.entries(base).filter(([, v]) => v));
  const s = qs.toString();
  return s ? `/admin/orders?${s}` : "/admin/orders";
}

export default async function AdminOrdersPage({ searchParams }: PageProps<"/admin/orders">) {
  const f = parseAdminOrderFilters(await searchParams);
  const [{ rows, total }, counts] = await Promise.all([listAdminOrders(f), adminOrderCounts()]);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const sortLink = Object.fromEntries(
    (["number", "created", "deliver", "name", "total"] as AdminOrderSort[]).map((col) => {
      const active = f.sort === col;
      // asc -> desc -> back to default (third click resets)
      const next = !active ? { sort: col, dir: col === "deliver" ? "asc" : "desc" } : f.dir === "asc" ? { sort: col, dir: "desc" } : { sort: null, dir: null };
      return [col, { href: hrefWith(f, { ...next, page: null }), arrow: active ? (f.dir === "asc" ? "↑" : "↓") : null }];
    }),
  ) as Record<AdminOrderSort, { href: string; arrow: string | null }>;

  const filtered = f.q || f.range || f.from || f.to || f.deliver;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-baseline gap-3">
        <h1 className="text-3xl font-bold">Захиалга</h1>
        <span className="text-muted-foreground">{total.toLocaleString("mn-MN")}</span>
      </div>

      <nav className="-mx-1 flex gap-1 overflow-x-auto border-b px-1" aria-label="Төлөв">
        {ADMIN_ORDER_TABS.map((t) => {
          const badge = t.key === "paid" ? counts.toPrepare : t.key === "pending_payment" ? counts.awaiting : 0;
          return (
            <Link
              key={t.key}
              href={hrefWith(f, { tab: t.key === "all" ? null : t.key, deliver: null, page: null, sort: null, dir: null })}
              className={cn(
                "-mb-px flex min-h-11 items-center gap-1.5 whitespace-nowrap border-b-2 px-3 text-sm font-medium",
                f.tab === t.key ? "border-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              {t.label}
              {badge ? <span className={cn("rounded-full px-1.5 text-xs", t.key === "paid" ? "bg-foreground text-background" : "bg-muted")}>{badge}</span> : null}
            </Link>
          );
        })}
      </nav>

      {f.tab === "paid" && counts.prepDays.length ? (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-muted-foreground">Хүргэх өдөр:</span>
          <Chip href={hrefWith(f, { deliver: null, page: null })} active={!f.deliver}>
            Бүх өдөр
          </Chip>
          {counts.prepDays.map(([day, n]) => (
            <Chip key={day || "none"} href={hrefWith(f, { deliver: day || null, page: null })} active={f.deliver === day && !!day}>
              {day ? formatDayChip(day) : "Очиж авах"} ({n})
            </Chip>
          ))}
        </div>
      ) : f.deliver ? (
        <div className="text-sm">
          <Link href={hrefWith(f, { deliver: null })} className="inline-flex items-center gap-1 rounded-full border px-3 py-1">
            Хүргэх өдөр: {formatDayChip(f.deliver)} <X className="size-3.5" aria-hidden />
          </Link>
        </div>
      ) : null}

      <form className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-end" action="/admin/orders">
        {f.tab !== "all" ? <input type="hidden" name="status" value={f.tab} /> : null}
        {f.deliver ? <input type="hidden" name="deliver" value={f.deliver} /> : null}
        <Input name="q" defaultValue={f.q} placeholder="Дугаар / нэр / утас" className="col-span-2 h-10 sm:w-56" aria-label="Захиалга хайх" />
        <label className="flex flex-col text-xs text-muted-foreground">
          Эхлэх
          <Input type="date" name="from" defaultValue={f.from} className="h-10 sm:w-40" />
        </label>
        <label className="flex flex-col text-xs text-muted-foreground">
          Дуусах
          <Input type="date" name="to" defaultValue={f.to} className="h-10 sm:w-40" />
        </label>
        <Button type="submit" size="sm" className="h-10">
          Шүүх
        </Button>
        {filtered ? (
          <Button size="sm" variant="ghost" className="h-10" asChild>
            <Link href={hrefWith(f, { q: null, range: null, from: null, to: null, deliver: null, page: null })}>Цэвэрлэх</Link>
          </Button>
        ) : null}
      </form>
      <div className="flex flex-wrap gap-2 text-sm">
        {DATE_PRESETS.map((p) => (
          <Chip key={p.key} href={hrefWith(f, { range: f.range === p.key ? null : p.key, from: null, to: null, page: null })} active={f.range === p.key}>
            {p.label}
          </Chip>
        ))}
      </div>

      {rows.length ? (
        <OrdersTable rows={rows} sortLink={sortLink} />
      ) : (
        <div className="flex flex-col items-center gap-3 rounded-lg border bg-background p-10 text-center text-muted-foreground">
          Энэ шүүлтэд тохирох захиалга алга
          <Button variant="outline" size="sm" asChild>
            <Link href="/admin/orders">Бүх захиалга харах</Link>
          </Button>
        </div>
      )}

      {pages > 1 ? (
        <nav className="flex items-center justify-center gap-2 text-sm" aria-label="Хуудас">
          {f.page > 1 ? (
            <Button size="sm" variant="outline" asChild>
              <Link href={hrefWith(f, { page: f.page - 1 })}>Өмнөх</Link>
            </Button>
          ) : null}
          <span>
            {f.page} / {pages}
          </span>
          {f.page < pages ? (
            <Button size="sm" variant="outline" asChild>
              <Link href={hrefWith(f, { page: f.page + 1 })}>Дараах</Link>
            </Button>
          ) : null}
        </nav>
      ) : null}
    </div>
  );
}

function Chip({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link href={href} className={cn("rounded-full border px-3 py-1", active ? "border-foreground bg-foreground text-background" : "border-border-strong hover:bg-muted")}>
      {children}
    </Link>
  );
}
