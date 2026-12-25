import type { Metadata } from "next";
import { Suspense } from "react";
import { ScrollReset } from "@/components/layout/scroll-reset";
import { AdminSidebar } from "@/features/admin/admin-sidebar";
import { AdminNavTracker } from "@/features/admin/ui/back-link";
import { NumberWheelGuard } from "@/features/admin/ui/form-parts";
import { requireRole } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/env";

export const metadata: Metadata = { title: { default: "Админ", template: "%s · Админ | Razor Decor" }, robots: { index: false } };

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  if (!isSupabaseConfigured) {
    return (
      <main className="flex flex-1 items-center justify-center p-10 text-center">
        <p>Админ хэсэг Supabase тохируулсны дараа ажиллана. README-г үзнэ үү.</p>
      </main>
    );
  }
  const profile = await requireRole(["operator", "super_admin"]);
  return (
    <div data-admin className="flex min-h-svh flex-col bg-page lg:flex-row print:bg-transparent">
      {/* Хажуугийн цэс 25 холбоостой: гараар ажилладаг хүн хуудас бүр дээр бүгдийг давах ёсгүй. */}
      <a
        href="#main"
        className="sr-only rounded-md bg-popover px-4 py-2 text-sm font-medium shadow-lift focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-60"
      >
        Үндсэн агуулга руу шилжих
      </a>
      <ScrollReset />
      <NumberWheelGuard />
      <Suspense fallback={null}>
        <AdminNavTracker />
      </Suspense>
      <AdminSidebar role={profile.role} />
      {/* `min-w-0`: lg-ийн мөр layout-д flex item нь агуулгын min-content-оос
          нарийсдаггүй — өргөн хүснэгт main-ийг дэлгэцнээс түлхэж гаргадаг. */}
      <main id="main" className="min-w-0 flex-1 px-4 py-8 lg:px-8 print:p-0">
        <div className="mx-auto max-w-7xl">{children}</div>
      </main>
    </div>
  );
}
