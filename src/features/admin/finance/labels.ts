export type PaymentStatus = "pending" | "paid" | "expired" | "cancelled" | "failed";

export const PAYMENT_STATUS_LABEL: Record<PaymentStatus, string> = {
  pending: "Хүлээгдэж буй",
  paid: "Төлөгдсөн",
  expired: "Хугацаа дууссан",
  cancelled: "Цуцлагдсан",
  failed: "Амжилтгүй",
};

export const PAYMENT_STATUS_TONE: Record<PaymentStatus, "neutral" | "solid" | "success" | "warning" | "danger"> = {
  pending: "warning",
  paid: "success",
  expired: "neutral",
  cancelled: "neutral",
  failed: "danger",
};
