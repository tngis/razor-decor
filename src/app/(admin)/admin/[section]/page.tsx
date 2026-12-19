import { notFound } from "next/navigation";
import { ADMIN_NAV } from "@/features/admin/nav";

export default async function AdminPlaceholder({ params }: PageProps<"/admin/[section]">) {
  const { section } = await params;
  const item = ADMIN_NAV.find((n) => n.href === `/admin/${section}`);
  if (!item) notFound();
  return (
    <div className="flex flex-col gap-3">
      <h1 className="text-3xl font-bold">{item.label}</h1>
      <p className="text-muted-foreground">Энэ хэсэг дараагийн шатанд хийгдэнэ.</p>
    </div>
  );
}
