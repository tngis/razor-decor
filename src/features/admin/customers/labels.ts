import type { Role } from "@/types/domain";

export const ROLES: Role[] = ["customer", "operator", "super_admin"];

export const ROLE_LABEL: Record<Role, string> = {
  customer: "Харилцагч",
  operator: "Оператор",
  super_admin: "Super admin",
};

export const ROLE_TONE: Record<Role, "neutral" | "solid" | "warning"> = {
  customer: "neutral",
  operator: "solid",
  super_admin: "warning",
};

export type PointsReason = "order_earned" | "order_redeemed" | "order_refund" | "review_bonus" | "adjustment";

/** Same wording as the customer's /account/points page. */
export const REASON_LABEL: Record<PointsReason, string> = {
  order_earned: "Захиалгаас цуглуулсан",
  order_redeemed: "Захиалгад ашигласан",
  order_refund: "Цуцлагдсан захиалгаас буцсан",
  review_bonus: "Үнэлгээний урамшуулал",
  adjustment: "Залруулга",
};

export const CUSTOMER_SORTS = {
  recent: "Шинээр бүртгүүлсэн",
  spend: "Их худалдан авалттай",
  last_order: "Сүүлд захиалсан",
  orders: "Олон захиалгатай",
  points: "Их оноотой",
} as const;

export type CustomerSort = keyof typeof CUSTOMER_SORTS;

export function formatPoints(n: number): string {
  return n.toLocaleString("mn-MN").replace(/\s/g, ",");
}

export function formatDelta(n: number): string {
  return n > 0 ? `+${formatPoints(n)}` : `−${formatPoints(Math.abs(n))}`;
}
