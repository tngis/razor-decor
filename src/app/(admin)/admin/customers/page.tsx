import { Users } from "lucide-react";
import Link from "next/link";
import { CustomersTable, CustomersToolbar } from "@/features/admin/customers/customers-table";
import { CUSTOMER_SORTS, ROLES, type CustomerSort } from "@/features/admin/customers/labels";
import { CUSTOMERS_PER_PAGE, getCustomers } from "@/features/admin/customers/queries";
import { Button } from "@/features/admin/ui/button";
import { EmptyState } from "@/features/admin/ui/empty-state";
import { PageHeader } from "@/features/admin/ui/page-header";
import { Pager, leaveEmptyPage, makeHref } from "@/features/admin/ui/pager";
import { requireRole } from "@/lib/auth";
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
  const sort: CustomerSort = sortParam && Object.hasOwn(CUSTOMER_SORTS, sortParam) ? (sortParam as CustomerSort) : "recent";
  const page = Math.max(0, (Number.parseInt(one(sp.page) ?? "1", 10) || 1) - 1);

  const { rows, total, error } = await getCustomers({ q, role, sort, page });
  if (error) throw new Error(`admin_customers: ${error}`);
  const href = makeHref("/admin/customers", { q, role, sort: sort === "recent" ? "" : sort });
  leaveEmptyPage(page, rows, error, href());

  return (
    <div className="space-y-6">
      <PageHeader title="Харилцагч" count={total} actions={<CustomersToolbar />} />
      {rows.length === 0 ? (
        <EmptyState
          icon={Users}
          title={q || role ? "Энэ шүүлтэд тохирох харилцагч алга" : "Харилцагч алга"}
          description={q || role ? "Өөр нэр эсвэл утасны дугаараар хайж үзнэ үү." : "Худалдан авагч бүртгүүлмэгц энд харагдана."}
          action={
            q || role ? (
              <Button variant="secondary" size="sm" asChild>
                <Link href="/admin/customers">Бүх харилцагч харах</Link>
              </Button>
            ) : null
          }
        />
      ) : (
        <>
          <CustomersTable rows={rows} sort={sort} />
          <Pager page={page} perPage={CUSTOMERS_PER_PAGE} total={total} href={(p) => href({ page: p > 0 ? String(p + 1) : "" })} />
        </>
      )}
    </div>
  );
}
