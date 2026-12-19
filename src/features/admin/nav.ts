import type { Role } from "@/types/domain";

export type AdminNavItem = { href: string; label: string; ready?: boolean; roles?: Role[] };

/** Every admin section from the spec. `ready` ones are built; the rest show a placeholder. */
export const ADMIN_NAV: AdminNavItem[] = [
  { href: "/admin", label: "Хянах самбар", ready: true },
  { href: "/admin/orders", label: "Захиалга", ready: true },
  { href: "/admin/cnc", label: "CNC хүсэлт", ready: true },
  { href: "/admin/products", label: "Бараа", ready: true },
  { href: "/admin/tags", label: "Шошго", ready: true },
  { href: "/admin/inventory", label: "Үлдэгдэл", ready: true },
  { href: "/admin/reservations", label: "Нөөцлөлт", ready: true },
  { href: "/admin/customers", label: "Харилцагч", ready: true },
  { href: "/admin/reviews", label: "Сэтгэгдэл", ready: true },
  { href: "/admin/feedback", label: "Санал хүсэлт", ready: true },
  { href: "/admin/returns", label: "Буцаалт", ready: true },
  { href: "/admin/promotions", label: "Хямдрал / Арга хэмжээ", ready: true },
  { href: "/admin/loyalty", label: "Урамшууллын оноо", ready: true },
  { href: "/admin/hero", label: "Hero", ready: true },
  { href: "/admin/home-sections", label: "Нүүрний хэсгүүд", ready: true },
  { href: "/admin/broadcasts", label: "SMS broadcast", ready: true },
  { href: "/admin/notifications", label: "Сайтын мэдэгдэл", ready: true },
  { href: "/admin/faq", label: "Түгээмэл асуулт", ready: true },
  { href: "/admin/blog", label: "Блог", ready: true },
  { href: "/admin/finance", label: "Санхүү", ready: true },
  { href: "/admin/finance/costs", label: "Зардал", ready: true },
  { href: "/admin/finance/costs/unit", label: "Барааны өртөг", ready: true },
  { href: "/admin/reports", label: "Тайлан", ready: true },
  { href: "/admin/settings", label: "Тохиргоо", ready: true, roles: ["super_admin"] },
  { href: "/admin/feature-flags", label: "Feature flag", ready: true, roles: ["super_admin"] },
];
