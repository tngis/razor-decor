import "server-only";
import { CNC_STATUS_LABEL } from "@/features/orders/status";
import type { CncStatus, OrderStatus } from "@/types/domain";
import type { NotifyInput } from "./server";

/** Notification texts for transactional events (kept here so emitters stay one-liners). */
const ORDER_TEXT: Partial<Record<OrderStatus, { title: string; body: string }>> = {
  paid: { title: "Төлбөр төлөгдлөө", body: "захиалгын төлбөр амжилттай төлөгдлөө. Бид бэлтгэж эхэлнэ." },
  processing: { title: "Захиалга бэлтгэгдэж байна", body: "захиалга бэлтгэгдэж эхэллээ." },
  shipped: { title: "Захиалга хүргэлтэнд гарлаа", body: "захиалга хүргэлтэнд гарлаа." },
  delivered: { title: "Захиалга хүргэгдлээ", body: "захиалга хүргэгдлээ. Бараандаа үнэлгээ өгөөрэй!" },
  cancelled: { title: "Захиалга цуцлагдлаа", body: "захиалга цуцлагдлаа. Асуух зүйл байвал бидэнтэй холбогдоно уу." },
};

export function orderNotification(order: { id: string; number: string }, status: OrderStatus): NotifyInput | null {
  const t = ORDER_TEXT[status];
  if (!t) return null;
  return { type: "order", title: t.title, body: `${order.number} ${t.body}`, href: `/account/orders/${order.id}`, data: { orderId: order.id, status } };
}

const CNC_TEXT: Partial<Record<CncStatus, string>> = {
  quoting: "үнийн саналыг тооцож байна.",
  quoted: "үнийн санал бэлэн боллоо. Санал үзээд төлбөрөө төлнө үү.",
  paid: "төлбөр төлөгдлөө. Үйлдвэрлэлд шилжинэ.",
  in_production: "үйлдвэрлэгдэж эхэллээ.",
  ready: "бэлэн боллоо. Хүлээн авах боломжтой.",
  handed_over: "хүлээлгэн өгөгдлөө. Баярлалаа!",
  rejected: "хүсэлтийг хүлээн авах боломжгүй боллоо.",
};

export function cncNotification(cnc: { id: string; number: string }, status: CncStatus): NotifyInput | null {
  const body = CNC_TEXT[status];
  if (!body) return null;
  return {
    type: "cnc",
    title: `CNC: ${CNC_STATUS_LABEL[status]}`,
    body: `${cnc.number} ${body}`,
    href: `/account/cnc/${cnc.id}`,
    data: { cncId: cnc.id, status },
  };
}

export function returnNotification(r: { orderId: string; orderNumber: string }, approved: boolean, note?: string | null): NotifyInput {
  return {
    type: "return",
    title: approved ? "Буцаалт зөвшөөрөгдлөө" : "Буцаалтын хүсэлт татгалзсан",
    body: approved
      ? `${r.orderNumber} захиалгын буцаалтын хүсэлт зөвшөөрөгдлөө. Бид тантай удахгүй холбогдоно.`
      : `${r.orderNumber} захиалгын буцаалтын хүсэлтийг хүлээн авах боломжгүй.${note ? ` Шалтгаан: ${note}` : ""}`,
    href: `/account/orders/${r.orderId}`,
    data: { orderId: r.orderId, approved },
  };
}
