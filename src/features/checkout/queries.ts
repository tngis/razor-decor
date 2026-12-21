import "server-only";
import { normalizeBlackout } from "@/lib/delivery";
import { isSupabaseConfigured } from "@/lib/env";
import { DEFAULT_SHIPPING, parseShipping, type ShippingSettings } from "@/lib/geo/zone";
import { createPublicClient } from "@/lib/supabase/public";
import { createClient } from "@/lib/supabase/server";

export type DeliveryConfig = { shipping: ShippingSettings; blackout: string[] };

/** Zones + pickup + blackout days, read with the anon client (settings are public). */
export async function getDeliveryConfig(): Promise<DeliveryConfig> {
  if (!isSupabaseConfigured) return { shipping: DEFAULT_SHIPPING, blackout: [] };
  const { data } = await createPublicClient().from("settings").select("key, value").in("key", ["shipping", "deliveryBlackout"]);
  const by = new Map((data ?? []).map((r) => [r.key as string, r.value]));
  return { shipping: parseShipping(by.get("shipping")), blackout: normalizeBlackout(by.get("deliveryBlackout")) };
}

export type SavedAddress = {
  id: string;
  label: string | null;
  recipientName: string;
  phone: string;
  city: string;
  district: string;
  khoroo: number | null;
  detail: string;
  note: string | null;
  isDefault: boolean;
};

export async function getMyAddresses(): Promise<SavedAddress[]> {
  if (!isSupabaseConfigured) return [];
  const supabase = await createClient();
  const { data } = await supabase.from("addresses").select("*").order("is_default", { ascending: false }).order("created_at");
  return (data ?? []).map((a) => ({
    id: a.id,
    label: a.label,
    recipientName: a.recipient_name,
    phone: a.phone,
    city: a.province,
    district: a.district,
    khoroo: a.khoroo ?? null,
    detail: a.detail,
    note: a.note,
    isDefault: a.is_default,
  }));
}
