"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ChevronDown, Menu, PanelLeftClose, PanelLeftOpen, Store } from "lucide-react";
import { Logo } from "@/components/layout/logo";
import { ThemeSwitcher } from "@/components/layout/theme-switcher";
import { cn } from "@/lib/utils";
import type { Role } from "@/types/domain";
import {
  ADMIN_NAV,
  ADMIN_QUICK,
  BADGE_LABEL,
  DEFAULT_OPEN_GROUP,
  NO_BADGES,
  type AdminNavLink,
  type SidebarBadges,
} from "./nav";
import { Dialog, DialogClose, DialogTrigger, DrawerContent } from "./ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "./ui/dropdown-menu";

/** Ширээний багана icon-only болж хураагдсан эсэх (хэрэглэгч бүрийн тохиргоо). */
const COLLAPSED_KEY = "admin-nav-collapsed";

/** Хулгана гарсны дараа flyout хаагдах хүртэлх хугацаа — icon-оос цонх руу
 *  шилжих зуур хаагдчихгүйн тулд. */
const RAIL_CLOSE_DELAY = 150;

const BADGE_PILL = "rounded-full bg-foreground px-1.5 text-[11px]/4 font-semibold text-background";
const BADGE_DOT =
  "absolute right-1 top-0.5 min-w-4 rounded-full bg-foreground px-1 text-center text-[10px]/4 font-semibold text-background";

/**
 * The counts come from their own request, not the layout: the layout re-renders
 * on every admin navigation and awaiting them there delays every click. A
 * minute of staleness on a badge is fine.
 */
function useSidebarBadges(): SidebarBadges {
  const { data } = useQuery<SidebarBadges>({
    queryKey: ["admin-sidebar-badges"],
    queryFn: async () => {
      const res = await fetch("/api/admin/badges", { cache: "no-store" });
      if (!res.ok) throw new Error(`badges ${res.status}`);
      return res.json();
    },
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  });
  return data ?? NO_BADGES;
}

/** Хуудас өөрөө цэсэнд байгаа дэд зам (`/admin/finance/costs`) — эцэг
 *  «Санхүү» нь тэнд идэвхтэй болохгүй. */
const NESTED_HREFS = ADMIN_NAV.flatMap((g) => g.links.map((l) => l.href)).filter((href, _, all) =>
  all.some((o) => o !== href && href.startsWith(`${o}/`)),
);

function isActive(pathname: string, href: string): boolean {
  if (href === "/admin") return pathname === "/admin";
  if (pathname !== href && !pathname.startsWith(`${href}/`)) return false;
  return !NESTED_HREFS.some((n) => n !== href && n.startsWith(`${href}/`) && (pathname === n || pathname.startsWith(`${n}/`)));
}

/** Загвар сонгогч. next-themes нэг түлхүүрт хадгалдаг тул дэлгүүрт ч хэрэгжинэ. */
function ThemeRow() {
  return (
    <div className="flex h-11 items-center justify-between gap-2 pl-3 pr-1">
      <span className="text-[11px] font-semibold uppercase tracking-[0.15em] text-muted-foreground">Загвар</span>
      <ThemeSwitcher />
    </div>
  );
}

function RailGroup({
  title,
  icon: Icon,
  links,
  pathname,
  badges,
}: {
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  links: AdminNavLink[];
  pathname: string;
  badges: SidebarBadges;
}) {
  const [open, setOpen] = React.useState(false);
  const closeTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const cancelClose = () => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    closeTimer.current = null;
  };
  const scheduleClose = () => {
    cancelClose();
    closeTimer.current = setTimeout(() => setOpen(false), RAIL_CLOSE_DELAY);
  };
  React.useEffect(() => cancelClose, []);
  // Хулганаар нээхэд курсор бичиж байсан талбартаа үлдэнэ.
  const byMouse = React.useRef(false);
  const writing = React.useRef<HTMLElement | null>(null);
  const goOnWriting = () => writing.current?.focus({ preventScroll: true });
  const justOpened = React.useRef(false);

  const active = links.some((l) => isActive(pathname, l.href));
  const badgeTotal = links.reduce((sum, l) => sum + (l.badge ? badges[l.badge] : 0), 0);
  // Хулганаар л hover-оор нээнэ; мэдрэгч дэлгэц, гар — дарахад.
  const isMouse = (e: React.PointerEvent) => e.pointerType === "mouse";

  return (
    // `modal={false}` — hover-оор нээгдсэн цонх хуудасны бусад хэсгийг түгжихгүй.
    <DropdownMenu
      open={open}
      onOpenChange={(next) => {
        if (next) {
          byMouse.current = justOpened.current = false;
          writing.current = null;
        }
        setOpen(next);
      }}
      modal={false}
    >
      <DropdownMenuTrigger
        aria-label={title}
        title={title}
        onPointerEnter={(e) => {
          if (!isMouse(e)) return;
          cancelClose();
          if (open) return;
          byMouse.current = justOpened.current = true;
          writing.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
          setOpen(true);
        }}
        onPointerLeave={(e) => isMouse(e) && scheduleClose()}
        onPointerDown={(e) => {
          // Hover-оор нээгдсэн бол дарах нь хаах ёсгүй (Radix trigger toggle хийдэг).
          if (isMouse(e) && open) e.preventDefault();
        }}
        className={cn(
          "relative flex min-h-10 items-center justify-center rounded-md outline-none transition-colors",
          "focus-visible:ring-2 focus-visible:ring-ring",
          active || open ? "bg-secondary text-foreground" : "text-muted-foreground hover:bg-accent hover:text-foreground",
        )}
      >
        <Icon className="size-4" />
        {badgeTotal > 0 && <span className={BADGE_DOT}>{badgeTotal}</span>}
      </DropdownMenuTrigger>
      <DropdownMenuContent
        side="right"
        align="start"
        sideOffset={8}
        className="min-w-52"
        onPointerEnter={cancelClose}
        // Radix цонхоо нээмэгц, мөн хулгана мөр дээгүүр өнгөрөхөд фокусыг авдаг.
        onFocus={() => {
          if (justOpened.current) goOnWriting();
          justOpened.current = false;
        }}
        onPointerLeave={(e) => {
          if (!isMouse(e)) return;
          goOnWriting();
          scheduleClose();
        }}
        onFocusOutside={(e) => byMouse.current && e.preventDefault()}
        onCloseAutoFocus={(e) => {
          if (!byMouse.current) return;
          e.preventDefault();
          if (document.activeElement === document.body) goOnWriting();
        }}
      >
        <p className="px-3 pb-1 pt-1.5 text-[11px] font-semibold uppercase tracking-[0.15em] text-muted-foreground">
          {title}
        </p>
        {links.map((l) => {
          const linkActive = isActive(pathname, l.href);
          const count = l.badge ? badges[l.badge] : 0;
          return (
            <DropdownMenuItem key={l.href} asChild>
              <Link
                href={l.href}
                aria-current={linkActive ? "page" : undefined}
                className={cn(linkActive && "bg-secondary font-medium")}
              >
                <l.icon className="size-4" />
                {l.label}
                {count > 0 && l.badge && (
                  <span className={cn("ml-auto", BADGE_PILL)}>
                    {count}
                    <span className="sr-only"> {BADGE_LABEL[l.badge]}</span>
                  </span>
                )}
              </Link>
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function AdminSidebar({ role }: { role: Role }) {
  const pathname = usePathname();
  const badges = useSidebarBadges();
  const groups = React.useMemo(
    () =>
      ADMIN_NAV.map((g) => ({ ...g, links: g.links.filter((l) => !l.roles || l.roles.includes(role)) })).filter(
        (g) => g.links.length > 0,
      ),
    [role],
  );

  // Нэг удаад ганц бүлэг нээлттэй (accordion). Нээлттэй бүлэг нь одоогийн
  // хуудасных — хадгалах шаардлагагүй, сервер ба клиент ижил утгаар эхэлнэ.
  const [open, setOpen] = React.useState<string | null>(
    () => groups.find((g) => g.title && g.links.some((l) => isActive(pathname, l.href)))?.title ?? DEFAULT_OPEN_GROUP,
  );

  // Өөр бүлгийн хуудас руу (жишээ нь самбарын холбоосоор) шилжвэл тэр бүлгийг нээнэ.
  const activeGroup = groups.find((g) => g.title && g.links.some((l) => isActive(pathname, l.href)))?.title ?? null;
  const [lastActiveGroup, setLastActiveGroup] = React.useState(activeGroup);
  if (activeGroup !== lastActiveGroup) {
    setLastActiveGroup(activeGroup);
    if (activeGroup) setOpen(activeGroup);
  }

  // Ширээний багана хураах — хүснэгт ихтэй хуудсанд 240px буцааж өгнө.
  // Mount-ын дараа уншина (SSR зөрөхгүй).
  const [collapsed, setCollapsed] = React.useState(false);
  React.useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage is only readable after mount
      setCollapsed(localStorage.getItem(COLLAPSED_KEY) === "1");
    } catch {
      // ignore — expanded by default
    }
  }, []);
  function toggleCollapsed() {
    setCollapsed((prev) => {
      try {
        localStorage.setItem(COLLAPSED_KEY, prev ? "0" : "1");
      } catch {
        // storage unavailable — state still works for the session
      }
      return !prev;
    });
  }

  function toggle(title: string) {
    setOpen((prev) => (prev === title ? null : title));
  }

  const renderLink = (l: AdminNavLink, close = false, iconOnly = false) => {
    const active = isActive(pathname, l.href);
    const badgeCount = l.badge ? badges[l.badge] : 0;
    const link = (
      <Link
        key={l.href}
        href={l.href}
        aria-current={active ? "page" : undefined}
        // Хураасан үед шошго харагдахгүй — hover-т гарах tooltip.
        title={iconOnly ? l.label : undefined}
        className={cn(
          "flex min-h-11 shrink-0 items-center gap-3 rounded-md px-3 py-2.5 text-sm transition-colors lg:min-h-0",
          iconOnly && "relative justify-center px-0",
          active ? "bg-secondary font-medium text-foreground" : "text-muted-foreground hover:bg-accent hover:text-foreground",
        )}
      >
        <l.icon className="size-4 shrink-0" />
        {iconOnly ? <span className="sr-only">{l.label}</span> : l.label}
        {badgeCount > 0 && l.badge ? (
          <span className={iconOnly ? BADGE_DOT : cn("ml-auto", BADGE_PILL)}>
            {badgeCount}
            <span className="sr-only"> {BADGE_LABEL[l.badge]}</span>
          </span>
        ) : null}
      </Link>
    );
    return close ? (
      <DialogClose asChild key={l.href}>
        {link}
      </DialogClose>
    ) : (
      link
    );
  };

  const renderGroups = (close = false) =>
    groups.map((g, i) =>
      g.title === null ? (
        <div key={i} className="flex flex-col gap-1">
          {g.links.map((l) => renderLink(l, close))}
        </div>
      ) : (
        <div key={g.title} className="flex flex-col gap-1">
          <button
            type="button"
            onClick={() => toggle(g.title!)}
            aria-expanded={open === g.title}
            className="flex w-full items-center justify-between px-3 pb-1 pt-4 text-[11px] font-semibold uppercase tracking-[0.15em] text-muted-foreground transition-colors hover:text-foreground"
          >
            {g.title}
            <ChevronDown className={cn("size-3.5 transition-transform", open === g.title && "rotate-180")} />
          </button>
          {/* Өндрийг 0fr ↔ 1fr grid мөрөөр анимэйшн хийнэ (`height: auto` руу
              transition ажилладаггүй). Хаалттай үед `inert` — нуусан холбоос
              Tab-д болон дэлгэц уншигчид хүрэхгүй. */}
          <div
            inert={open !== g.title}
            className={cn(
              "grid transition-[grid-template-rows,opacity] duration-200 ease-out motion-reduce:transition-none",
              open === g.title ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
            )}
          >
            <div className="flex min-h-0 flex-col gap-1 overflow-hidden">{g.links.map((l) => renderLink(l, close))}</div>
          </div>
        </div>
      ),
    );

  // Хураасан багана: бүлэг бүр ганц icon — дээр нь очих/дарахад холбоосууд нь
  // хажууд гарна (Linear, VS Code-ийн адил). Гарчиггүй бүлэг (самбар) шууд.
  const renderRail = () =>
    groups.map((g, i) =>
      g.title === null || !g.icon ? (
        <div key={g.title ?? i} className="flex flex-col gap-1">
          {g.links.map((l) => renderLink(l, false, true))}
        </div>
      ) : (
        <RailGroup key={g.title} title={g.title} icon={g.icon} links={g.links} pathname={pathname} badges={badges} />
      ),
    );

  const currentLabel = groups.flatMap((g) => g.links).find((l) => isActive(pathname, l.href))?.label ?? "Админ";

  const storeLink = (iconOnly = false) => (
    <Link
      href="/"
      title={iconOnly ? "Дэлгүүр рүү буцах" : undefined}
      className={cn(
        "flex items-center gap-3 rounded-md py-2.5 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground",
        iconOnly ? "justify-center" : "px-3",
      )}
    >
      <Store className="size-4" />
      {iconOnly ? <span className="sr-only">Дэлгүүр рүү буцах</span> : "Дэлгүүр рүү буцах"}
    </Link>
  );

  // Ширээний компьютерт багана дэлгэцэнд наалдана (`sticky`, бүтэн өндөр);
  // цэсний жагсаалт өөрөө тусдаа гүйнэ — лого ба доод холбоос хөдөлгөөнгүй.
  // Утсан дээр aside нь 56px-ийн дээд мөр — `sticky top-0` тул цэсний товч үргэлж гарт.
  return (
    <aside
      className={cn(
        "sticky top-0 z-40 bg-card lg:flex lg:h-svh lg:shrink-0 lg:flex-col print:hidden",
        collapsed ? "lg:w-16" : "lg:w-60",
      )}
    >
      {/* ── Mobile: top bar + slide-in sheet ── */}
      <div className="flex h-14 items-center gap-2 px-3 lg:hidden">
        <Dialog>
          <DialogTrigger
            type="button"
            className="flex size-11 items-center justify-center rounded-md transition-colors hover:bg-accent"
            aria-label="Цэс нээх"
          >
            <Menu className="size-5" />
          </DialogTrigger>
          <DrawerContent
            side="left"
            title="Админ цэс"
            heading={
              <span className="flex items-center gap-2">
                <Logo className="text-xl!" />
                <span className="text-xs font-medium text-muted-foreground">admin</span>
              </span>
            }
            bodyClassName="flex flex-col overflow-hidden px-4 pb-[max(env(safe-area-inset-bottom),1rem)]"
          >
            {/* Зөвхөн энэ хэсэг гүйнэ — «Загвар» ба «Дэлгүүр рүү буцах» доор үргэлж харагдана. */}
            <div className="-mx-4 min-h-0 flex-1 overflow-y-auto overscroll-contain px-4">
              <div className="mb-2 grid grid-cols-3 gap-2">
                {ADMIN_QUICK.map((q) => {
                  const badgeCount = q.badge ? badges[q.badge] : 0;
                  const active = isActive(pathname, q.href);
                  return (
                    <DialogClose asChild key={q.href}>
                      <Link
                        href={q.href}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "relative flex flex-col items-center justify-center gap-1.5 rounded-lg px-1 py-3 text-center text-xs/tight font-medium transition-colors",
                          active ? "bg-secondary" : "bg-secondary/50 hover:bg-accent",
                        )}
                      >
                        <q.icon className="size-5" />
                        {q.label}
                        {badgeCount > 0 && q.badge && (
                          <span className={cn("absolute right-1.5 top-1.5", BADGE_PILL)}>
                            {badgeCount}
                            <span className="sr-only"> {BADGE_LABEL[q.badge]}</span>
                          </span>
                        )}
                      </Link>
                    </DialogClose>
                  );
                })}
              </div>

              <nav aria-label="Админ цэс" className="flex flex-col gap-1">
                {renderGroups(true)}
              </nav>
            </div>

            <div className="mt-2 shrink-0 pt-2">
              <ThemeRow />
              <DialogClose asChild>{storeLink()}</DialogClose>
            </div>
          </DrawerContent>
        </Dialog>
        <span className="text-sm font-medium">{currentLabel}</span>
      </div>

      {/* ── Desktop: grouped accordion column ── */}
      <div className={cn("hidden h-16 shrink-0 items-center lg:flex", collapsed ? "justify-center" : "pl-6 pr-3")}>
        {!collapsed && (
          <span className="flex min-w-0 items-center gap-2">
            <Logo className="text-[15px]!" />
            <span className="text-xs font-medium text-muted-foreground">admin</span>
          </span>
        )}
        <button
          type="button"
          onClick={toggleCollapsed}
          aria-label={collapsed ? "Цэсийг дэлгэх" : "Цэсийг хураах"}
          title={collapsed ? "Цэсийг дэлгэх" : "Цэсийг хураах"}
          className={cn(
            "flex size-9 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground",
            !collapsed && "ml-auto",
          )}
        >
          {collapsed ? <PanelLeftOpen className="size-4" /> : <PanelLeftClose className="size-4" />}
        </button>
      </div>
      {/* `min-h-0` байхгүй бол flex хүүхэд агуулгаараа сунаж overflow хэзээ ч
          идэвхжихгүй. `overscroll-contain` — гүйлт хуудас руу үсрэхгүй. */}
      <nav
        aria-label="Админ цэс"
        className={cn(
          "hidden flex-col gap-1 overflow-y-auto overscroll-contain lg:flex lg:min-h-0 lg:flex-1",
          collapsed ? "no-scrollbar px-2" : "px-3",
        )}
      >
        {collapsed ? renderRail() : renderGroups()}
      </nav>
      <div className={cn("mt-auto hidden shrink-0 space-y-1 lg:block", collapsed ? "p-2" : "p-3")}>
        {/* Switch 64px-д багтахгүй — хураасан үед нуугдана. */}
        {!collapsed && <ThemeRow />}
        {storeLink(collapsed)}
      </div>
    </aside>
  );
}
