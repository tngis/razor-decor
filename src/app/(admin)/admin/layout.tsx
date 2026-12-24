import type { Metadata } from "next";
import { AdminSidebar } from "@/features/admin/admin-sidebar";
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
    <div data-admin className="flex min-h-svh flex-col lg:flex-row">
      <AdminSidebar role={profile.role} />
      {/* `min-w-0`: lg-ийн мөр layout-д flex item нь агуулгын min-content-оос
          нарийсдаггүй — өргөн хүснэгт main-ийг дэлгэцнээс түлхэж гаргадаг. */}
      <main id="main" className="min-w-0 flex-1 bg-muted/30 px-4 py-8 lg:px-8 print:bg-transparent print:p-0">
        <div className="mx-auto max-w-7xl">{children}</div>
      </main>
    </div>
  );
}
