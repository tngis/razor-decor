import type { Metadata } from "next";
import Link from "next/link";
import { ProsePage } from "@/components/layout/prose-page";
import { Button } from "@/components/ui/button";
import { PicturePlaceholder } from "@/components/ui/misc";

export const metadata: Metadata = { title: "Бидний тухай" };

export default function AboutPage() {
  return (
    <ProsePage className="max-w-4xl" title="Бидний тухай" lead="Razor Decor бол өөрсдийн үйлдвэрт төмөр бүтээгдэхүүн зохион бүтээж, үйлдвэрлэдэг монгол брэнд.">
      <PicturePlaceholder label="Үйлдвэрийн зураг" className="aspect-[16/9] w-full" />
      <h2>Үйлдвэрлэлийн процесс</h2>
      <p>[Дизайн → лазер/CNC зүсэлт → гагнуур → нунтаг будаг → чанарын шалгалт. Агуулгыг дараа оруулна.]</p>
      <h2>Материал, чанар</h2>
      <p>[Ашигладаг материал, баталгааны нөхцөл.]</p>
      <h2>Захиалгаар хийлгэх</h2>
      <p>Хашаа, хаалга зэрэг тусгай хэмжээ, бөөний захиалгыг хүлээн авна.</p>
      <div>
        <Button asChild><Link href="/custom-order">Хүсэлт илгээх</Link></Button>
      </div>
    </ProsePage>
  );
}
