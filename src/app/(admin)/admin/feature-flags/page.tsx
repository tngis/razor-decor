import { FlagToggle } from "@/features/admin/flag-toggle";
import { requireRole } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Feature flag" };

export default async function FeatureFlagsPage() {
  await requireRole(["super_admin"]);
  const supabase = await createClient();
  const { data } = await supabase.from("feature_flags").select("key, enabled, description, updated_at").order("key");
  return (
    <div className="flex max-w-3xl flex-col gap-5">
      <h1 className="text-3xl font-bold">Feature flag</h1>
      <ul className="divide-y rounded border">
        {(data ?? []).map((f) => (
          <li key={f.key} className="flex items-center gap-4 p-4">
            <div className="flex-1">
              <p className="font-mono text-sm font-semibold">{f.key}</p>
              <p className="text-sm text-muted-foreground">{f.description}</p>
              <p className="text-xs text-muted-foreground">Шинэчилсэн: {formatDateTime(f.updated_at)}</p>
            </div>
            <FlagToggle flagKey={f.key} enabled={f.enabled} />
          </li>
        ))}
      </ul>
    </div>
  );
}
