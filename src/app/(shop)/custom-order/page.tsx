import type { Metadata } from "next";
import { ProsePage } from "@/components/layout/prose-page";
import { CustomRequestForm } from "@/features/cnc/custom-request-form";

export const metadata: Metadata = { title: "Захиалгат ба бөөний хүсэлт" };

export default function CustomOrderPage() {
  return (
    <ProsePage title="Захиалгат ба бөөний хүсэлт" lead="Хашаа, хаалга, тусгай хэмжээний бүтээгдэхүүн болон байгууллагын бөөний захиалгыг хүлээн авна. 1–2 хоногт холбогдоно.">
      <CustomRequestForm />
    </ProsePage>
  );
}
