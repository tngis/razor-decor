export const metadata = { title: "Хямдрал / Арга хэмжээ" };

export default function AdminPromotionsPage() {
  return (
    <div className="flex flex-col gap-3">
      <h1 className="text-3xl font-bold">Хямдрал / Арга хэмжээ</h1>
      <p className="text-muted-foreground">
        Энэ хэсэг дараагийн шатанд хийгдэнэ. Хямдрал нь захиалгын үнийн тооцоолол (create_order) дээр нөлөөлөх тул тусад нь
        төлөвлөж хийнэ.
      </p>
    </div>
  );
}
