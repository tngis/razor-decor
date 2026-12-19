import type { Metadata } from "next";
import { Container } from "@/components/ui/misc";
import { CheckoutForm } from "@/features/checkout/checkout-form";
import { getDeliveryMethods, getMyAddresses } from "@/features/checkout/queries";
import { getProfile } from "@/lib/auth";

export const metadata: Metadata = { title: "Захиалга баталгаажуулах", robots: { index: false } };

export default async function CheckoutPage() {
  const profile = await getProfile();
  const [methods, addresses] = await Promise.all([getDeliveryMethods(), profile ? getMyAddresses() : []]);
  return (
    <Container className="flex flex-col gap-6 py-8 md:py-10">
      <h1 className="text-[34px] font-bold md:text-[44px]">Захиалга</h1>
      <CheckoutForm
        methods={methods}
        addresses={addresses}
        profile={profile ? { name: profile.fullName ?? "", phone: profile.phone ?? "", points: profile.pointsBalance } : null}
      />
    </Container>
  );
}
