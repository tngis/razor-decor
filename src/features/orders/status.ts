import type { CncStatus, OrderStatus } from "@/types/domain";

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  pending_payment: "Төлбөр хүлээгдэж буй",
  paid: "Төлөгдсөн",
  processing: "Бэлтгэж буй",
  shipped: "Хүргэлтэнд гарсан",
  delivered: "Хүргэгдсэн",
  cancelled: "Цуцлагдсан",
  returned: "Буцаалт",
};

export const ORDER_FLOW: OrderStatus[] = ["pending_payment", "paid", "processing", "shipped", "delivered"];

export const ORDER_STATUS_TONE: Record<OrderStatus, "neutral" | "solid" | "success" | "warning" | "danger"> = {
  pending_payment: "warning",
  paid: "solid",
  processing: "solid",
  shipped: "solid",
  delivered: "success",
  cancelled: "danger",
  returned: "neutral",
};

export const CNC_STATUS_LABEL: Record<CncStatus, string> = {
  received: "Хүлээн авсан",
  quoting: "Үнэ тооцож байна",
  quoted: "Санал илгээсэн",
  paid: "Төлсөн",
  in_production: "Үйлдвэрлэж байна",
  ready: "Бэлэн",
  handed_over: "Хүлээлгэн өгсөн",
  rejected: "Татгалзсан",
  quote_expired: "Санал хугацаа дууссан",
};

export const CNC_FLOW: CncStatus[] = ["received", "quoting", "quoted", "paid", "in_production", "ready", "handed_over"];
