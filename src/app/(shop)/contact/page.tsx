import type { Metadata } from "next";
import { ProsePage } from "@/components/layout/prose-page";
import { PicturePlaceholder } from "@/components/ui/misc";
import { getStoreInfo } from "@/lib/settings";

export const metadata: Metadata = { title: "Холбоо барих" };
export const revalidate = 300;

export default async function ContactPage() {
  const store = await getStoreInfo();
  const rows: [string, React.ReactNode][] = [
    ["Утас", store.phone ? <a href={`tel:${store.phone.replace(/\s/g, "")}`} className="hover:underline">{store.phone}</a> : null],
    ["Имэйл", store.email ? <a href={`mailto:${store.email}`} className="hover:underline">{store.email}</a> : null],
    ["Хаяг", store.address || null],
    ["Ажлын цаг", store.hours || null],
  ];
  return (
    <ProsePage className="max-w-5xl" title="Холбоо барих">
      <dl className="grid gap-x-8 gap-y-3 sm:grid-cols-[160px_1fr]">
        {rows.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="font-semibold">{label}</dt>
            <dd className={value ? undefined : "text-muted-foreground"}>{value ?? "Тун удахгүй"}</dd>
          </div>
        ))}
      </dl>
      <PicturePlaceholder label="Газрын зураг" className="aspect-[16/9] w-full" />
    </ProsePage>
  );
}
