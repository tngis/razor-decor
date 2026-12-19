import type { Metadata } from "next";
import Link from "next/link";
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
    <div className="flex min-h-screen flex-col md:flex-row">
      <aside className="border-b md:sticky md:top-0 md:h-screen md:w-60 md:shrink-0 md:overflow-y-auto md:border-b-0 md:border-r">
        <div className="flex items-center justify-between px-5 py-4">
          <Link href="/admin" className="font-display text-lg font-bold tracking-[0.06em]">RAZOR · ADMIN</Link>
        </div>
        <AdminSidebar role={profile.role} />
        <div className="px-5 py-4 text-xs text-muted-foreground">
          {profile.fullName} · {profile.role === "super_admin" ? "Super admin" : "Operator"}
          <br />
          <Link href="/" className="underline">Дэлгүүр рүү</Link>
        </div>
      </aside>
      <main className="min-w-0 flex-1 p-5 md:p-8">{children}</main>
    </div>
  );
}
