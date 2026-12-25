import type { Metadata } from "next";
import { ProsePage } from "@/components/layout/prose-page";
import { Accordion } from "@/components/ui/accordion";
import { getFaqGroups } from "@/features/faq/queries";
import { sanitizeRichText } from "@/lib/sanitize";

export const metadata: Metadata = { title: "Тусламж: хүргэлт, буцаалт, түгээмэл асуулт" };

export const revalidate = 300;

export default async function HelpPage() {
  const groups = await getFaqGroups();
  const faqAccordion = (items: { id: string; question: string; answerHtml: string }[]) => (
    <Accordion
      items={items.map((f) => ({
        id: f.id,
        title: f.question,
        content: (
          <div
            className="space-y-3 [&_a]:underline [&_blockquote]:border-l-2 [&_blockquote]:border-border-strong [&_blockquote]:pl-4 [&_h2]:text-xl [&_h3]:text-lg [&_h3]:font-semibold [&_img]:rounded [&_ol]:list-decimal [&_ol]:pl-5 [&_p:empty]:min-h-[1lh]"
            dangerouslySetInnerHTML={{ __html: sanitizeRichText(f.answerHtml) }}
          />
        ),
      }))}
    />
  );
  return (
    <ProsePage title="Тусламж">
      <h2 id="delivery" className="scroll-mt-24">Хүргэлтийн нөхцөл</h2>
      <ul>
        <li>Улаанбаатар хот дотор: [ҮНЭ], 1–2 хоног.</li>
        <li>Орон нутаг: унаанд тавьж өгнө, [ҮНЭ].</li>
        <li>Үйлдвэрээс очиж авах: үнэгүй.</li>
      </ul>
      <h2 id="returns" className="scroll-mt-24">Буцаалтын нөхцөл</h2>
      <ul>
        <li>Хүлээн авснаас хойш [7] хоногийн дотор, хэрэглээгүй, бүрэн бүтэн бол буцаана.</li>
        <li>Хувийн тохиргоотой бараа (дугаарын хавтан, CNC захиалга) буцаагдахгүй.</li>
        <li>“Захиалгын дэлгэрэнгүй” хэсгээс буцаах хүсэлт илгээнэ.</li>
      </ul>
      <h2 id="faq" className="scroll-mt-24">Түгээмэл асуулт</h2>
      {groups.length === 1
        ? faqAccordion(groups[0].items)
        : groups.map((g) => (
            <section key={g.category} className="flex flex-col gap-2">
              <h3 className="mt-2 text-lg font-semibold">{g.category}</h3>
              {faqAccordion(g.items)}
            </section>
          ))}
    </ProsePage>
  );
}
