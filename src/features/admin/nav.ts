import type { Role } from "@/types/domain";

export type AdminNavItem = { href: string; label: string; ready?: boolean; roles?: Role[] };

/** Every admin section from the spec. `ready` ones are built; the rest show a placeholder. */
export const ADMIN_NAV: AdminNavItem[] = [
  { href: "/admin", label: "Хянах самбар", ready: true },
  { href: "/admin/orders", label: "Захиалга", ready: true },
  { href: "/admin/cnc", label: "CNC хүсэлт", ready: true },
  { href: "/admin/products", label: "Бараа", ready: true },
  { href: "/admin/tags", label: "Tag" },
  { href: "/admin/inventory", label: "Inventory" },
  { href: "/admin/reservations", label: "Reservation" },
  { href: "/admin/customers", label: "Харилцагч" },
  { href: "/admin/reviews", label: "Сэтгэгдэл" },
  { href: "/admin/feedback", label: "Санал хүсэлт" },
  { href: "/admin/promotions", label: "Хямдрал / Арга хэмжээ" },
  { href: "/admin/loyalty", label: "Loyalty" },
  { href: "/admin/hero", label: "Hero" },
  { href: "/admin/home-sections", label: "Нүүрний хэсгүүд" },
  { href: "/admin/broadcasts", label: "Мэдэгдэл / Broadcast" },
  { href: "/admin/finance", label: "Санхүү" },
  { href: "/admin/reports", label: "Тайлан" },
  { href: "/admin/settings", label: "Тохиргоо", roles: ["super_admin"] },
  { href: "/admin/feature-flags", label: "Feature flag", ready: true, roles: ["super_admin"] },
];
