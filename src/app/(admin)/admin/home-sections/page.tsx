import Link from "next/link";
import { HomeSectionsEditor } from "@/features/admin/content/home-sections-editor";
import { parseHomeSections, withAllBlocks, DEFAULT_HOME_SECTIONS } from "@/features/admin/content/home-sections";
import { requireRole } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Нүүрний хэсгүүд" };

export default async function AdminHomeSectionsPage() {
  await requireRole(["operator", "super_admin"]);
  const supabase = await createClient();
  const [{ data: setting }, { data: cats }] = await Promise.all([
    supabase.from("settings").select("value, updated_at").eq("key", "home_sections").maybeSingle(),
    supabase.from("categories").select("id, name, is_active").order("sort_order"),
  ]);
  const sections = withAllBlocks(setting ? parseHomeSections(setting.value) : DEFAULT_HOME_SECTIONS);
  const categories = (cats ?? []).map((c) => ({ id: c.id as string, name: c.is_active ? (c.name as string) : `${c.name} (идэвхгүй)` }));

  return (
    <div className="flex max-w-4xl flex-col gap-5">
      <div>
        <h1 className="text-3xl font-bold">Нүүрний хэсгүүд</h1>
        <p className="text-sm text-muted-foreground">
          Нүүр хуудсанд ямар хэсэг, ямар дарааллаар харагдахыг тохируулна.{" "}
          <Link href="/" target="_blank" className="underline">Нүүр хуудсыг нээх</Link>
        </p>
        {setting?.updated_at ? <p className="text-xs text-muted-foreground">Сүүлд хадгалсан: {formatDateTime(setting.updated_at)}</p> : null}
      </div>
      <HomeSectionsEditor initial={sections} categories={categories} />
    </div>
  );
}
