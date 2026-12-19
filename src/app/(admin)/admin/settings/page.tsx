import Link from "next/link";
import { DeliveryMethodsForm, ReservationSettingsForm, StoreSettingsForm } from "@/features/admin/content/settings-forms";
import { requireRole } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Тохиргоо" };

type Obj = Record<string, unknown>;
const str = (v: unknown) => (typeof v === "string" ? v : "");
const obj = (v: unknown): Obj => (v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : {});

export default async function AdminSettingsPage() {
  await requireRole(["super_admin"]);
  const supabase = await createClient();
  const { data } = await supabase.from("settings").select("key, value, updated_at");
  const byKey = new Map((data ?? []).map((r) => [r.key as string, r as { key: string; value: unknown; updated_at: string }]));

  const store = obj(byKey.get("store")?.value);
  const methodsRaw = byKey.get("delivery_methods")?.value;
  const methods = (Array.isArray(methodsRaw) ? methodsRaw : []).map((m: Obj) => ({
    code: str(m.code),
    label: str(m.label),
    fee: Number.isInteger(m.fee) ? (m.fee as number) : 0,
    eta: str(m.eta),
  }));
  const reservation = obj(byKey.get("reservation")?.value);
  const loyalty = byKey.get("loyalty");

  // How many orders reference each configured code (those codes can't be renamed).
  const usage = Object.fromEntries(
    await Promise.all(
      methods.map(async (m) => {
        const { count } = await supabase.from("orders").select("id", { count: "exact", head: true }).eq("delivery_method", m.code);
        return [m.code, count ?? 0] as const;
      }),
    ),
  );

  const updated = (key: string) => {
    const at = byKey.get(key)?.updated_at;
    return at ? <p className="-mt-2 text-xs text-muted-foreground">Шинэчилсэн: {formatDateTime(at)}</p> : null;
  };

  return (
    <div className="flex max-w-4xl flex-col gap-6">
      <h1 className="text-3xl font-bold">Тохиргоо</h1>

      <StoreSettingsForm
        initial={{ name: str(store.name) || "Razor Decor", phone: str(store.phone), email: str(store.email), address: str(store.address), hours: str(store.hours) }}
      />
      {updated("store")}

      <DeliveryMethodsForm initial={methods} usage={usage} />
      {updated("delivery_methods")}

      <ReservationSettingsForm initial={{ ttl_minutes: Number.isInteger(reservation.ttl_minutes) ? (reservation.ttl_minutes as number) : 30 }} />
      {updated("reservation")}

      {loyalty ? (
        <section className="flex flex-col gap-2 rounded border p-5">
          <h2 className="text-xl font-semibold">Loyalty</h2>
          <p className="text-sm text-muted-foreground">
            <Link href="/admin/loyalty" className="underline">Loyalty</Link> хэсгээс засна.
          </p>
          <pre className="overflow-x-auto rounded bg-muted p-3 text-xs">{JSON.stringify(loyalty.value, null, 2)}</pre>
        </section>
      ) : null}
    </div>
  );
}
