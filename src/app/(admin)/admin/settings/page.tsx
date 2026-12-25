import { ReservationSettingsForm, StoreSettingsForm } from "@/features/admin/content/settings-forms";
import { BlackoutEditor } from "@/features/admin/delivery/blackout-editor";
import { ZoneEditor } from "@/features/admin/delivery/zone-editor";
import { PageHeader } from "@/features/admin/ui/page-header";
import { requireRole } from "@/lib/auth";
import { DELIVERY_BLACKOUT_KEY, normalizeBlackout } from "@/lib/delivery";
import { parseShipping } from "@/lib/geo/zone";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Тохиргоо" };

type Obj = Record<string, unknown>;
const str = (v: unknown) => (typeof v === "string" ? v : "");
const obj = (v: unknown): Obj => (v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : {});

export default async function AdminSettingsPage() {
  await requireRole(["super_admin"]);
  const supabase = await createClient();
  const { data, error } = await supabase.from("settings").select("key, value, updated_at");
  // Empty fields would look like empty settings, and be saved as such.
  if (error) throw error;
  const setting = (key: string) => {
    const row = data?.find((r) => r.key === key);
    return { value: row?.value as unknown, savedAt: row?.updated_at as string | undefined };
  };

  const store = setting("store");
  const shipping = setting("shipping");
  const blackout = setting(DELIVERY_BLACKOUT_KEY);
  const reservation = setting("reservation");
  const shop = obj(store.value);
  const ttl = obj(reservation.value).ttl_minutes;

  return (
    <div className="space-y-6">
      <PageHeader title="Тохиргоо" />
      <StoreSettingsForm
        savedAt={store.savedAt}
        initial={{ name: str(shop.name) || "Razor Decor", phone: str(shop.phone), email: str(shop.email), address: str(shop.address), hours: str(shop.hours) }}
      />
      <ReservationSettingsForm savedAt={reservation.savedAt} initial={{ ttl_minutes: Number.isInteger(ttl) ? (ttl as number) : 30 }} />
      <BlackoutEditor savedAt={blackout.savedAt} initial={normalizeBlackout(blackout.value)} now={new Date().toISOString()} />
      <ZoneEditor savedAt={shipping.savedAt} initial={parseShipping(shipping.value)} />
    </div>
  );
}
