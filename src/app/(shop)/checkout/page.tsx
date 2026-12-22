import type { Metadata } from "next";
import { Container } from "@/components/ui/misc";
import { CheckoutForm } from "@/features/checkout/checkout-form";
import { getDeliveryConfig, getMyAddresses } from "@/features/checkout/queries";
import { getProfile } from "@/lib/auth";
import { getStoreInfo } from "@/lib/settings";

export const metadata: Metadata = { title: "Захиалга баталгаажуулах", robots: { index: false } };

export default async function CheckoutPage() {
  const profile = await getProfile();
  const [config, addresses, store] = await Promise.all([getDeliveryConfig(), profile ? getMyAddresses() : [], getStoreInfo()]);
  return (
    <Container size="page" className="flex flex-col gap-6 py-8 md:py-10">
      <h1 className="text-[34px] font-bold md:text-[44px]">Захиалга</h1>
      <CheckoutForm
        config={config}
        addresses={addresses}
        storePhone={store.phone}
        profile={profile ? { name: profile.fullName ?? "", phone: profile.phone ?? "", points: profile.pointsBalance } : null}
      />
    </Container>
  );
}
