import { Container } from "@/components/ui/misc";
import { CheckoutSkeleton } from "@/features/checkout/checkout-form";

export default function Loading() {
  return (
    <Container size="page" className="flex flex-col gap-6 py-8 md:py-10">
      <h1 className="text-[34px] font-bold md:text-[44px]">Захиалга</h1>
      <CheckoutSkeleton />
    </Container>
  );
}
