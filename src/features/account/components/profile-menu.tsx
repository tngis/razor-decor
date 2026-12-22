"use client";

import { useQueryClient } from "@tanstack/react-query";
import {
  Gift,
  HelpCircle,
  LayoutDashboard,
  LogIn,
  LogOut,
  Mail,
  Moon,
  Package,
  PackageSearch,
  Sun,
  User,
  UserCog,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { AlertDialog as AD } from "radix-ui";
import { useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { PROFILE_SUMMARY_KEY, useProfileSummary } from "@/features/account/use-profile-summary";
import { Avatar } from "@/features/profile/avatar";
import { clearCheckoutDraft } from "@/features/checkout/draft";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

/** Header user menu (adapted from vonscent's ProfileMenu). */
export function ProfileMenu() {
  const { profile, loading, configured } = useProfileSummary();
  const [confirmSignOut, setConfirmSignOut] = useState(false);

  return (
    <>
      <SignOutDialog open={confirmSignOut} onOpenChange={setConfirmSignOut} />
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label={profile ? "Профайл цэс" : "Нэвтрэх цэс"}
            className="flex size-11 items-center justify-center rounded hover:bg-muted"
          >
            {profile ? (
              <Avatar name={profile.name} url={profile.avatar} className="size-10 text-xs" />
            ) : loading ? (
              // Empty circle while loading, so the icon doesn't jump from "guest" to the avatar.
              <span className="size-10 rounded-full bg-muted" aria-hidden />
            ) : (
              <User className="size-[22px]" strokeWidth={1.8} />
            )}
          </button>
        </DropdownMenuTrigger>

        <DropdownMenuContent align="end">
          {configured && !loading && !profile ? (
            <>
              <DropdownMenuItem asChild>
                <Link href="/login" className="font-semibold">
                  <LogIn /> Нэвтрэх / Бүртгүүлэх
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href="/track">
                  <PackageSearch /> Захиалга шалгах
                </Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
            </>
          ) : null}

          {profile ? (
            <>
              <DropdownMenuItem asChild className="gap-3 py-2.5">
                <Link href="/account">
                  <Avatar name={profile.name} url={profile.avatar} className="size-10 text-sm" />
                  <span className="min-w-0">
                    <span className="block truncate text-[15px] font-semibold">{profile.name}</span>
                    {profile.handle ? (
                      <span className="block truncate text-[13px] text-muted-foreground">{profile.handle}</span>
                    ) : null}
                  </span>
                </Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <Link href="/account/orders">
                  <Package /> Миний захиалга
                </Link>
              </DropdownMenuItem>
              {profile.loyaltyOn ? (
                <DropdownMenuItem asChild>
                  <Link href="/account/points">
                    <Gift /> Урамшууллын оноо
                  </Link>
                </DropdownMenuItem>
              ) : null}
              <DropdownMenuItem asChild>
                <Link href="/account/profile">
                  <UserCog /> Миний мэдээлэл
                </Link>
              </DropdownMenuItem>
            </>
          ) : null}

          <DropdownMenuItem asChild>
            <Link href="/help">
              <HelpCircle /> Тусламж
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href="/contact">
              <Mail /> Холбоо барих
            </Link>
          </DropdownMenuItem>

          <DropdownMenuSeparator />
          {/* Not a menu item: picking a theme should not close the menu. */}
          <div className="flex items-center gap-3 px-3 py-1.5 text-[15px]">
            <span>Загвар</span>
            <ThemeSwitch className="ml-auto" />
          </div>

          {profile?.isStaff ? (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <Link href="/admin" className="font-semibold">
                  <LayoutDashboard /> Админ хэсэг
                </Link>
              </DropdownMenuItem>
            </>
          ) : null}

          {profile ? (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                // Keep the menu out of the way: the confirm dialog opens instead of signing out at once.
                onSelect={(e) => {
                  e.preventDefault();
                  setConfirmSignOut(true);
                }}
                className="text-danger focus:bg-danger/10 [&_svg]:text-danger"
              >
                <LogOut /> Гарах
              </DropdownMenuItem>
            </>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  );
}

function SignOutDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [pending, setPending] = useState(false);

  async function signOut() {
    setPending(true);
    await createClient().auth.signOut();
    clearCheckoutDraft();
    queryClient.setQueryData(PROFILE_SUMMARY_KEY, null);
    onOpenChange(false);
    setPending(false);
    router.replace("/");
    router.refresh();
  }

  return (
    <AD.Root open={open} onOpenChange={onOpenChange}>
      <AD.Portal>
        <AD.Overlay className="fixed inset-0 z-50 bg-black/40" />
        <AD.Content className="fixed left-1/2 top-1/2 z-50 flex w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 flex-col gap-4 rounded border bg-background p-6 shadow-lg">
          <AD.Title className="text-xl font-semibold">Гарах уу?</AD.Title>
          <AD.Description className="text-[15px] text-muted-foreground">
            Та бүртгэлээсээ гарч, дахин нэвтрэх шаардлагатай болно.
          </AD.Description>
          <div className="flex justify-end gap-2">
            <AD.Cancel asChild>
              <Button variant="outline">Болих</Button>
            </AD.Cancel>
            <Button variant="danger" onClick={signOut} disabled={pending}>
              {pending ? "Гарч байна…" : "Гарах"}
            </Button>
          </div>
        </AD.Content>
      </AD.Portal>
    </AD.Root>
  );
}

const subscribe = () => () => {};

function ThemeSwitch({ className }: { className?: string }) {
  const { resolvedTheme, setTheme } = useTheme();
  // The theme is only known on the client; render a neutral state during SSR.
  const mounted = useSyncExternalStore(subscribe, () => true, () => false);
  const options = [
    { value: "light", label: "Цайвар", icon: Sun },
    { value: "dark", label: "Бараан", icon: Moon },
  ] as const;
  return (
    <div role="radiogroup" aria-label="Загвар" className={cn("flex rounded border p-0.5", className)}>
      {options.map(({ value, label, icon: Icon }) => {
        const active = mounted && resolvedTheme === value;
        return (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={label}
            title={label}
            onClick={() => setTheme(value)}
            className={cn(
              "flex size-8 items-center justify-center rounded-sm transition-colors",
              active ? "bg-foreground text-background" : "text-muted-foreground hover:bg-muted",
            )}
          >
            <Icon className="size-4" />
          </button>
        );
      })}
    </div>
  );
}
