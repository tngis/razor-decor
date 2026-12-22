import type { Metadata } from "next";
import { Container, PicturePlaceholder } from "@/components/ui/misc";
import { CncForm } from "@/features/cnc/cnc-form";
import { notFound } from "next/navigation";
import { getProfile } from "@/lib/auth";
import { getFlags } from "@/lib/flags";

export const metadata: Metadata = {
  title: "CNC зүсвэрийн захиалга",
  description: "Өөрийн зургаар хар төмөр, зэвэрдэггүй ган, хөнгөн цагаан CNC зүсвэр хийлгэх. 1 ажлын өдөрт үнийн санал.",
};

export default async function CncPage() {
  if (!(await getFlags()).cnc_orders) notFound();
  const profile = await getProfile();
  return (
    <>
      <section className="bg-muted">
        <Container size="page" className="grid items-center gap-8 py-12 md:grid-cols-2">
          <div className="flex flex-col gap-4">
            <h1 className="text-[40px] font-bold leading-tight md:text-[52px]">Өөрийн зургаар CNC зүсвэр</h1>
            <p className="max-w-lg text-lg text-muted-foreground">Файл эсвэл гар зургаа илгээгээд 1 ажлын өдөрт үнийн санал аваарай.</p>
          </div>
          <PicturePlaceholder label="Хийсэн ажлын жишээ" className="aspect-[16/9] w-full bg-border" />
        </Container>
      </section>
      <Container size="page" className="py-10">
        <CncForm profile={profile ? { name: profile.fullName ?? "", phone: profile.phone ?? "" } : null} />
      </Container>
    </>
  );
}
