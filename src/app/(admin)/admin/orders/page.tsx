import Link from "next/link";
import { OrdersTable, type AdminOrderRow } from "@/features/admin/orders-table";
import { ORDER_STATUS_LABEL } from "@/features/orders/status";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import type { OrderStatus } from "@/types/domain";

export const metadata = { title: "Захиалга" };

const STATUSES = Object.keys(ORDER_STATUS_LABEL) as OrderStatus[];

export default async function AdminOrdersPage({ searchParams }: PageProps<"/admin/orders">) {
  const { status } = await searchParams;
  const current = STATUSES.includes(status as OrderStatus) ? (status as OrderStatus) : undefined;
  const supabase = await createClient();
  let q = supabase
    .from("orders")
    .select("id, number, customer_name, phone, total, status, delivery_method, created_at, user_id")
    .order("created_at", { ascending: false })
    .limit(500);
  if (current) q = q.eq("status", current);
  const { data } = await q;
  const rows: AdminOrderRow[] = (data ?? []).map((o) => ({
    id: o.id,
    number: o.number,
    customerName: o.customer_name,
    phone: o.phone,
    total: o.total,
    status: o.status,
    deliveryMethod: o.delivery_method,
    createdAt: o.created_at,
    guest: !o.user_id,
  }));
  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-3xl font-bold">Захиалга</h1>
      <nav className="flex flex-wrap gap-2" aria-label="Төлөв">
        {[undefined, ...STATUSES].map((s) => (
          <Link key={s ?? "all"} href={s ? `/admin/orders?status=${s}` : "/admin/orders"} className={cn("rounded-full border px-3 py-1.5 text-sm", current === s ? "border-foreground bg-foreground text-background" : "border-border-strong")}>
            {s ? ORDER_STATUS_LABEL[s] : "Бүгд"}
          </Link>
        ))}
      </nav>
      <OrdersTable rows={rows} />
    </div>
  );
}
