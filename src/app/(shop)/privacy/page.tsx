import type { Metadata } from "next";
import { ProsePage } from "@/components/layout/prose-page";

export const metadata: Metadata = { title: "Нууцлалын бодлого" };

export default function PrivacyPage() {
  return (
    <ProsePage title="Нууцлалын бодлого" lead="[Хуулийн зөвлөхөөр хянуулсан эцсийн текстийг оруулна.]">
      <h2>Цуглуулах мэдээлэл</h2>
      <p>Нэр, утасны дугаар, хүргэлтийн хаяг, захиалгын түүх. Төлбөрийн картын мэдээллийг бид хадгалахгүй (QPay-ээр дамжина).</p>
      <h2>Ашиглах зорилго</h2>
      <p>Захиалга биелүүлэх, хүргэлт, SMS мэдэгдэл, урамшууллын оноо тооцох.</p>
      <h2>Гуравдагч тал</h2>
      <p>QPay (төлбөр), SMS үйлчилгээ үзүүлэгч, хостинг. [...]</p>
    </ProsePage>
  );
}
