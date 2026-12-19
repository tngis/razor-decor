import "server-only";
import { isSupabaseConfigured } from "@/lib/env";
import { createPublicClient } from "@/lib/supabase/public";
import { createClient } from "@/lib/supabase/server";
import type { DeliveryMethod } from "@/types/domain";

const DEMO_METHODS: DeliveryMethod[] = [
  { code: "ub_standard", label: "Улаанбаатар хот дотор", fee: 5000, eta: "1–2 хоног" },
  { code: "pickup", label: "Үйлдвэрээс очиж авах", fee: 0, eta: "Бэлэн болмогц" },
  { code: "countryside", label: "Орон нутаг (унаанд тавих)", fee: 10000, eta: "2–4 хоног" },
];

export async function getDeliveryMethods(): Promise<DeliveryMethod[]> {
  if (!isSupabaseConfigured) return DEMO_METHODS;
  const { data } = await createPublicClient().from("settings").select("value").eq("key", "delivery_methods").single();
  return (data?.value as DeliveryMethod[]) ?? DEMO_METHODS;
}

export type SavedAddress = {
  id: string;
  label: string | null;
  recipientName: string;
  phone: string;
  province: string;
  district: string;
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
    province: a.province,
    district: a.district,
    detail: a.detail,
    note: a.note,
    isDefault: a.is_default,
  }));
}
