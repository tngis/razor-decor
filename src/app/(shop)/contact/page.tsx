import type { Metadata } from "next";
import { ProsePage } from "@/components/layout/prose-page";
import { PicturePlaceholder } from "@/components/ui/misc";

export const metadata: Metadata = { title: "Холбоо барих" };

export default function ContactPage() {
  return (
    <ProsePage title="Холбоо барих">
      <dl className="grid gap-x-8 gap-y-3 sm:grid-cols-[160px_1fr]">
        <dt className="font-semibold">Утас</dt><dd>[УТАС]</dd>
        <dt className="font-semibold">Имэйл</dt><dd>[ИМЭЙЛ]</dd>
        <dt className="font-semibold">Хаяг</dt><dd>[ҮЙЛДВЭРИЙН ХАЯГ]</dd>
        <dt className="font-semibold">Ажлын цаг</dt><dd>[Даваа–Баасан 09:00–18:00]</dd>
        <dt className="font-semibold">Сошиал</dt><dd>[Facebook, Instagram]</dd>
      </dl>
      <PicturePlaceholder label="Газрын зураг" className="aspect-[16/9] w-full" />
    </ProsePage>
  );
}
