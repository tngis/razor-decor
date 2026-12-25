import {
  Award,
  BarChart3,
  Bell,
  BellRing,
  Boxes,
  Calculator,
  CalendarHeart,
  CircleHelp,
  Coins,
  Cog,
  Flag,
  GalleryHorizontal,
  Globe,
  LayoutDashboard,
  LayoutList,
  Lock,
  Megaphone,
  MessageSquarePlus,
  MessageSquareText,
  Newspaper,
  Package,
  Receipt,
  Settings,
  ShoppingCart,
  SlidersHorizontal,
  Tag,
  Undo2,
  Users,
  Wallet,
  Warehouse,
} from "lucide-react";
import type { Role } from "@/types/domain";

/** Sidebar counts, from `/api/admin/badges`. */
export type SidebarBadges = { newOrders: number; newCnc: number; outOfStock: number };

export const NO_BADGES: SidebarBadges = { newOrders: 0, newCnc: 0, outOfStock: 0 };

/**
 * Тоолуурын badge нь дэлгэц уншигчид ганц тоо болж уншигддаг («3») тул
 * утга нь `sr-only` мөрөөр хэлэгдэнэ.
 */
export const BADGE_LABEL: Record<keyof SidebarBadges, string> = {
  newOrders: "бэлдэх захиалга",
  newCnc: "шинэ CNC хүсэлт",
  outOfStock: "дууссан бараа",
};

export type AdminNavLink = {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: keyof SidebarBadges;
  /** Only these roles see the link (the page checks too). */
  roles?: Role[];
};

export type AdminNavGroup = {
  /** `null` — гарчиггүй, үргэлж нээлттэй (самбар). */
  title: string | null;
  /** Хураасан баганад бүлгийг төлөөлөх icon (гарчигтай бүлэгт). */
  icon?: React.ComponentType<{ className?: string }>;
  links: AdminNavLink[];
};

export const ADMIN_NAV: AdminNavGroup[] = [
  {
    title: null,
    links: [{ href: "/admin", label: "Хяналтын самбар", icon: LayoutDashboard }],
  },
  {
    title: "Борлуулалт",
    icon: Receipt,
    links: [
      { href: "/admin/orders", label: "Захиалга", icon: ShoppingCart, badge: "newOrders" },
      { href: "/admin/cnc", label: "CNC хүсэлт", icon: Cog, badge: "newCnc" },
      { href: "/admin/returns", label: "Буцаалт", icon: Undo2 },
      { href: "/admin/customers", label: "Харилцагч", icon: Users },
      { href: "/admin/reports", label: "Тайлан", icon: BarChart3 },
      { href: "/admin/finance", label: "Санхүү", icon: Calculator },
      { href: "/admin/finance/costs", label: "Зардал", icon: Wallet },
      { href: "/admin/finance/costs/unit", label: "Барааны өртөг", icon: Coins },
    ],
  },
  {
    title: "Каталог",
    icon: Package,
    links: [
      { href: "/admin/products", label: "Бараа", icon: Boxes, badge: "outOfStock" },
      { href: "/admin/reservations", label: "Нөөцлөлт", icon: Lock },
      { href: "/admin/tags", label: "Шошго", icon: Tag },
    ],
  },
  {
    title: "Маркетинг",
    icon: Megaphone,
    links: [
      { href: "/admin/promotions", label: "Арга хэмжээ", icon: CalendarHeart },
      { href: "/admin/loyalty", label: "Урамшууллын оноо", icon: Award },
      { href: "/admin/reviews", label: "Сэтгэгдэл", icon: MessageSquareText },
      { href: "/admin/feedback", label: "Санал хүсэлт", icon: MessageSquarePlus },
      { href: "/admin/broadcasts", label: "SMS мэдэгдэл", icon: BellRing },
      { href: "/admin/notifications", label: "Сайтын мэдэгдэл", icon: Bell },
    ],
  },
  {
    title: "Сайт",
    icon: Globe,
    links: [
      { href: "/admin/hero", label: "Нүүрний баннер", icon: GalleryHorizontal },
      { href: "/admin/home-sections", label: "Нүүрний хэсгүүд", icon: LayoutList },
      { href: "/admin/faq", label: "Түгээмэл асуулт", icon: CircleHelp },
      { href: "/admin/blog", label: "Блог", icon: Newspaper },
    ],
  },
  // Гарчиггүй байхад «Сайт» хаагдсан үед эдгээр нь түүний доор үлдэж
  // «Сайт»-ын хэсэг мэт ойлгогддог (vonscent) — тиймээс өөрийн гарчигтай.
  {
    title: "Систем",
    icon: SlidersHorizontal,
    links: [
      { href: "/admin/settings", label: "Тохиргоо", icon: Settings, roles: ["super_admin"] },
      { href: "/admin/feature-flags", label: "Feature flag", icon: Flag, roles: ["super_admin"] },
    ],
  },
];

/** Утасны цэсний дээд хэсгийн хурдан товчлол — админы өдөржин нээдэг гурван дэлгэц. */
export const ADMIN_QUICK: AdminNavLink[] = [
  { href: "/admin/orders", label: "Захиалга", icon: ShoppingCart, badge: "newOrders" },
  { href: "/admin/products", label: "Бараа", icon: Boxes, badge: "outOfStock" },
  { href: "/admin/products?stock=scarce&sort=stock", label: "Үлдэгдэл бага", icon: Warehouse },
];

/** Идэвхтэй хуудас ямар ч бүлэгт хамаарахгүй үед (самбар) нээгдэх бүлэг. */
export const DEFAULT_OPEN_GROUP = "Борлуулалт";
