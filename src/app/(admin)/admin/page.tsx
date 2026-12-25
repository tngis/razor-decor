import { ArrowRight, Boxes, Cog, PackageCheck, PackageX, TrendingUp, TriangleAlert, Undo2 } from "lucide-react";
import Link from "next/link";
import { getDashboard } from "@/features/admin/dashboard";
import { Badge } from "@/features/admin/ui/badge";
import { Button } from "@/features/admin/ui/button";
import { Card } from "@/features/admin/ui/card";
import { ORDER_STATUS_LABEL } from "@/features/orders/status";
import { formatDateTime, formatMNT } from "@/lib/format";

export const metadata = { title: "Хяналтын самбар" };

const ROW = "-mx-2 flex min-h-11 items-center justify-between gap-3 rounded-md px-2 text-sm transition-colors hover:bg-muted md:min-h-9";

export default async function AdminHome() {
  const { sales, statusCounts, recent, cncNew, returnsNew, stock, topSellers } = await getDashboard();
  const toPrepare = statusCounts.find((s) => s.status === "paid")?.count ?? 0;

  // What waits for someone. A line with nothing waiting is not shown.
  const waiting = [
    { icon: PackageCheck, label: "Бэлдэх захиалга", count: toPrepare, href: "/admin/orders?status=paid" },
    { icon: Cog, label: "Үнэ тооцох CNC хүсэлт", count: cncNew, href: "/admin/cnc" },
    { icon: Undo2, label: "Шийдвэрлэх буцаалт", count: returnsNew, href: "/admin/returns" },
  ].filter((w) => w.count > 0);

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-semibold">Хяналтын самбар</h1>

      {waiting.length > 0 ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {waiting.map((w) => (
            <Card key={w.label} className="flex items-center justify-between gap-3 px-4 py-3">
              <h2 className="flex min-w-0 items-center gap-2 text-sm font-medium">
                <w.icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                <span className="truncate">{w.label}</span>
                <Badge tone="solid" className="px-2 tabular-nums">
                  {w.count}
                </Badge>
              </h2>
              <Button asChild variant="secondary" size="sm">
                <Link href={w.href}>
                  Харах <ArrowRight />
                </Link>
              </Button>
            </Card>
          ))}
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {[
          { label: "Өнөөдрийн борлуулалт", value: sales.today },
          { label: "Энэ сарын борлуулалт", value: sales.month },
          { label: "Нийт борлуулалт", value: sales.total },
        ].map((s) => (
          <Card key={s.label} className="p-5">
            <TrendingUp className="size-5 text-muted-foreground" aria-hidden />
            <p className="mt-3 text-2xl font-semibold tabular-nums">{formatMNT(s.value)}</p>
            <p className="text-sm text-muted-foreground">{s.label}</p>
          </Card>
        ))}
      </div>

      <Card className="p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-medium">Захиалга төлөвөөр</h2>
          <MoreLink href="/admin/orders">Бүгд</MoreLink>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-7">
          {statusCounts.map((s) => (
            <Link key={s.status} href={`/admin/orders?status=${s.status}`} className="rounded-lg bg-muted/60 p-3 text-center transition-colors hover:bg-accent">
              <p className="text-xl font-semibold tabular-nums">{s.count}</p>
              <p className="text-xs text-muted-foreground">{ORDER_STATUS_LABEL[s.status]}</p>
            </Link>
          ))}
        </div>
      </Card>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        {[
          { icon: Boxes, label: "Идэвхтэй бараа", value: stock.products, href: "/admin/products?status=active" },
          { icon: TriangleAlert, label: "Үлдэгдэл багатай", value: stock.low, href: "/admin/products?stock=low&sort=stock" },
          { icon: PackageX, label: "Дууссан", value: stock.out, href: "/admin/products?stock=out" },
        ].map((s) => (
          <Link key={s.label} href={s.href} className="rounded-lg bg-card p-5 transition-colors hover:bg-accent">
            <s.icon className="size-5 text-muted-foreground" aria-hidden />
            <p className="mt-3 text-2xl font-semibold tabular-nums">{s.value}</p>
            <p className="text-sm text-muted-foreground">{s.label}</p>
          </Link>
        ))}
      </div>

      {/* `grid-cols-1` is minmax(0,1fr): without it a long name widens its column past a phone's edge. */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="mb-3 font-medium">Сүүлийн захиалга</h2>
          {recent.length === 0 ? (
            <p className="text-sm text-muted-foreground">Захиалга алга.</p>
          ) : (
            <ul>
              {recent.map((o) => (
                <li key={o.id}>
                  <Link href={`/admin/orders/${o.id}`} className={ROW}>
                    <span className="shrink-0 font-mono">{o.number}</span>
                    <span className="min-w-0 truncate text-muted-foreground">{formatDateTime(o.created_at)}</span>
                    <span className="shrink-0 font-medium tabular-nums">{formatMNT(o.total)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-medium">Үлдэгдэл багассан</h2>
            <MoreLink href="/admin/products?stock=scarce&sort=stock">Бүгд</MoreLink>
          </div>
          {stock.scarce.length === 0 ? (
            <p className="text-sm text-muted-foreground">Сэрэмжлүүлэг алга.</p>
          ) : (
            <ul>
              {stock.scarce.map((p) => (
                <li key={p.id}>
                  {/* Straight to the row that can fix it. */}
                  <Link href={`/admin/products?q=${encodeURIComponent(p.name)}`} className={ROW}>
                    <span className="min-w-0 truncate">{p.name}</span>
                    <Badge tone={p.available > 0 ? "warning" : "danger"} className="shrink-0 tabular-nums">
                      {p.available > 0 ? `${p.available} ш` : "Дууссан"}
                    </Badge>
                  </Link>
                </li>
              ))}
              {stock.scarceTotal > stock.scarce.length ? (
                <li className="pt-2 text-xs text-muted-foreground">Бусад {stock.scarceTotal - stock.scarce.length} барааг жагсаалтаас харна уу.</li>
              ) : null}
            </ul>
          )}
        </Card>
      </div>

      <Card className="p-5">
        <h2 className="mb-1 font-medium">Эрэлттэй бараа</h2>
        <p className="mb-3 text-xs text-muted-foreground">Сүүлийн 30 хоногийн борлуулалтаар.</p>
        {topSellers.length === 0 ? (
          <p className="text-sm text-muted-foreground">Захиалга орж эхэлмэгц хамгийн их зарагдсан бараа энд гарна.</p>
        ) : (
          <ul>
            {topSellers.map((p) => (
              <li key={p.id}>
                <Link href={`/admin/products/${p.id}`} className={ROW}>
                  <span className="min-w-0 truncate">{p.name}</span>
                  <span className="shrink-0 tabular-nums text-muted-foreground">
                    {p.qty} ш · {formatMNT(p.revenue)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

function MoreLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="-my-2 flex min-h-11 items-center gap-1 text-sm underline-offset-4 hover:underline md:min-h-9">
      {children} <ArrowRight className="size-3.5" aria-hidden />
    </Link>
  );
}
