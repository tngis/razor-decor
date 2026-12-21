import type { Metadata } from "next";
import { AddressBook } from "@/features/account/address-book";
import { getDeliveryConfig, getMyAddresses } from "@/features/checkout/queries";
import { requireProfile } from "@/lib/auth";

export const metadata: Metadata = { title: "Хүргэлтийн хаягууд", robots: { index: false } };

export default async function AddressesPage() {
  const profile = await requireProfile("/account/addresses");
  const [addresses, config] = await Promise.all([getMyAddresses(), getDeliveryConfig()]);
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-[34px] font-bold">Хүргэлтийн хаягууд</h1>
      <AddressBook addresses={addresses} shipping={config.shipping} profile={{ name: profile.fullName ?? "", phone: profile.phone ?? "" }} />
    </div>
  );
}
