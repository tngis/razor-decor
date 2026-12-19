export type ReviewStatus = "published" | "hidden";
export type RequestStatus = "new" | "contacted" | "closed";
export type ReturnStatus = "requested" | "approved" | "rejected" | "completed";
export type CustomRequestType = "custom_size" | "wholesale";

type Tone = "neutral" | "solid" | "success" | "warning" | "danger";

export const REVIEW_STATUSES: ReviewStatus[] = ["published", "hidden"];
export const REVIEW_STATUS_LABEL: Record<ReviewStatus, string> = { published: "Нийтлэгдсэн", hidden: "Нуусан" };
export const REVIEW_STATUS_TONE: Record<ReviewStatus, Tone> = { published: "success", hidden: "neutral" };

export const REQUEST_STATUSES: RequestStatus[] = ["new", "contacted", "closed"];
export const REQUEST_STATUS_LABEL: Record<RequestStatus, string> = { new: "Шинэ", contacted: "Холбогдсон", closed: "Хаасан" };
export const REQUEST_STATUS_TONE: Record<RequestStatus, Tone> = { new: "warning", contacted: "neutral", closed: "success" };

export const CUSTOM_REQUEST_TYPE_LABEL: Record<CustomRequestType, string> = { custom_size: "Захиалгат хэмжээ", wholesale: "Бөөний" };

export const RETURN_STATUSES: ReturnStatus[] = ["requested", "approved", "rejected", "completed"];
export const RETURN_STATUS_LABEL: Record<ReturnStatus, string> = {
  requested: "Хүлээгдэж буй",
  approved: "Зөвшөөрсөн",
  rejected: "Татгалзсан",
  completed: "Дууссан",
};
export const RETURN_STATUS_TONE: Record<ReturnStatus, Tone> = {
  requested: "warning",
  approved: "solid",
  rejected: "danger",
  completed: "success",
};

export function isOneOf<T extends string>(list: readonly T[], value: unknown): value is T {
  return typeof value === "string" && (list as readonly string[]).includes(value);
}
