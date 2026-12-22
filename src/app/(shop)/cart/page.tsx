import type { Metadata } from "next";
import { Container } from "@/components/ui/misc";
import { CartView } from "@/features/cart/cart-view";

export const metadata: Metadata = { title: "Сагс", robots: { index: false } };

export default function CartPage() {
  return (
    <Container size="page" className="flex flex-col gap-6 py-8 md:py-10">
      <h1 className="text-[34px] font-bold md:text-[44px]">Сагс</h1>
      <CartView />
    </Container>
  );
}
