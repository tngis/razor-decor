import { ExternalLink } from "lucide-react";
import Link from "next/link";
import { DEFAULT_HOME_SECTIONS, parseHomeSections, withAllBlocks } from "@/features/admin/content/home-sections";
import { HomeSectionsEditor } from "@/features/admin/content/home-sections-editor";
import { Button } from "@/features/admin/ui/button";
import { PageHeader } from "@/features/admin/ui/page-header";
import { requireRole } from "@/lib/auth";
import { getFlags } from "@/lib/flags";
import { formatDateTime } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Нүүрний хэсгүүд" };

export default async function AdminHomeSectionsPage() {
  await requireRole(["operator", "super_admin"]);
  const supabase = await createClient();
  const [{ data: setting, error }, { data: categories, error: categoriesError }, flags] = await Promise.all([
    supabase.from("settings").select("value, updated_at").eq("key", "home_sections").maybeSingle(),
    supabase.from("categories").select("id, name, is_active").order("sort_order"),
    getFlags(),
  ]);
  if (error ?? categoriesError) throw error ?? categoriesError;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Нүүрний хэсгүүд"
        description={
          <>
            Нүүр хуудсанд юу, ямар дарааллаар гарахыг тохируулна. Хамгийн дээр нь үргэлж{" "}
            <Link href="/admin/hero" className="text-foreground underline underline-offset-4">
              нүүрний баннер
            </Link>{" "}
            байна. Сум, нүдэн тэмдэг дармагц дэлгүүрт солигдоно.
          </>
        }
        tip={setting?.updated_at ? `Сүүлд хадгалсан: ${formatDateTime(setting.updated_at)}` : undefined}
        actions={
          <Button asChild variant="secondary">
            <a href="/" target="_blank" rel="noreferrer">
              <ExternalLink />
              Сайтад харах
            </a>
          </Button>
        }
      />
      <HomeSectionsEditor
        initial={withAllBlocks(setting ? parseHomeSections(setting.value) : DEFAULT_HOME_SECTIONS)}
        categories={(categories ?? []).map((c) => ({ id: c.id as string, name: c.name as string, active: c.is_active as boolean }))}
        cncEnabled={flags.cnc_orders}
      />
    </div>
  );
}
