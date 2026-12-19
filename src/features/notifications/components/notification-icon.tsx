import { Bell, Megaphone, Package, RotateCcw, Wrench } from "lucide-react";
import type { NotificationType } from "../types";

const ICONS = { order: Package, cnc: Wrench, return: RotateCcw, announcement: Megaphone, system: Bell } as const;

export function NotificationIcon({ type, className }: { type: NotificationType; className?: string }) {
  const Icon = ICONS[type] ?? Bell;
  return <Icon className={className} strokeWidth={1.8} aria-hidden />;
}
