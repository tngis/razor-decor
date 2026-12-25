import { Flag } from "lucide-react";
import { getProfileNames, profileName } from "@/features/admin/customers/queries";
import { FlagList } from "@/features/admin/flag-list";
import { EmptyState } from "@/features/admin/ui/empty-state";
import { PageHeader } from "@/features/admin/ui/page-header";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Feature flag" };

export default async function FeatureFlagsPage() {
  await requireRole(["super_admin"]);
  const supabase = await createClient();
  const { data } = await supabase.from("feature_flags").select("key, enabled, description, updated_at, updated_by").order("key");
  const rows = data ?? [];
  const names = await getProfileNames(rows.flatMap((r) => (r.updated_by ? [r.updated_by] : [])));
  return (
    <div className="space-y-6">
      <PageHeader title="Feature flag" description="Дэлгүүрийн хэсгүүдийг бүх харилцагчид нээх, хаах унтраалга." />
      {rows.length ? (
        <FlagList
          rows={rows.map((r) => ({ key: r.key, enabled: r.enabled, description: r.description, updatedAt: r.updated_at, updatedBy: profileName(names.get(r.updated_by ?? "")) }))}
        />
      ) : (
        <EmptyState icon={Flag} title="Feature flag алга" />
      )}
    </div>
  );
}
