import { SaleEventForm } from "@/features/sale-events/admin/event-form";
import { getOtherOpenEvents, getPickerProducts } from "@/features/sale-events/admin/queries";
import { requireRole } from "@/lib/auth";

export const metadata = { title: "Арга хэмжээ нэмэх · Хямдрал" };

export default async function NewSaleEventPage() {
  await requireRole(["operator", "super_admin"]);
  const [products, others] = await Promise.all([getPickerProducts(), getOtherOpenEvents()]);
  return (
    <div className="flex max-w-6xl flex-col gap-6">
      <h1 className="text-3xl font-bold">Арга хэмжээ нэмэх</h1>
      <SaleEventForm
        products={products}
        others={others}
        initial={{ name: "", description: "", bannerUrl: "", startsAt: "", endsAt: "", isActive: false, priority: 0, items: [] }}
      />
    </div>
  );
}
