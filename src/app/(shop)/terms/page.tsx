import type { Metadata } from "next";
import { ProsePage } from "@/components/layout/prose-page";

export const metadata: Metadata = { title: "Үйлчилгээний нөхцөл" };

export default function TermsPage() {
  return (
    <ProsePage title="Үйлчилгээний нөхцөл" lead="[Хуулийн зөвлөхөөр хянуулсан эцсийн текстийг оруулна.]">
      <nav aria-label="Агуулга"><ul><li><a href="#general">Ерөнхий</a></li><li><a href="#orders">Захиалга, төлбөр</a></li><li><a href="#delivery">Хүргэлт, буцаалт</a></li><li><a href="#points">Урамшууллын оноо</a></li></ul></nav>
      <h2 id="general">1. Ерөнхий</h2><p>[...]</p>
      <h2 id="orders">2. Захиалга, төлбөр</h2><p>[...]</p>
      <h2 id="delivery">3. Хүргэлт, буцаалт</h2><p>[...]</p>
      <h2 id="points">4. Урамшууллын оноо</h2><p>[...]</p>
    </ProsePage>
  );
}
