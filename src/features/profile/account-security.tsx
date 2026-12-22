"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, Textarea } from "@/components/ui/input";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { clearCheckoutDraft } from "@/features/checkout/draft";
import { createClient } from "@/lib/supabase/client";
import { cancelAccountDeletion, requestAccountDeletion } from "./actions";

export function AccountSecurity({ deletionRequestedAt }: { deletionRequestedAt: string | null }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [pending, start] = useTransition();

  return (
    <section className="flex flex-col gap-4 rounded border p-5">
      <h2 className="text-xl font-semibold">Бүртгэл</h2>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-semibold">Нууц код</p>
          <p className="text-sm text-muted-foreground">SMS кодоор баталгаажуулаад шинэ 4 оронтой код тохируулна.</p>
        </div>
        <Button variant="outline" size="sm" asChild>
          <Link href="/forgot-password?next=/account">Нууц код солих</Link>
        </Button>
      </div>

      <hr className="border-border" />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-semibold">Гарах</p>
          <p className="text-sm text-muted-foreground">Энэ төхөөрөмж дээрх нэвтрэлтийг дуусгана.</p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={async () => {
            await createClient().auth.signOut();
            clearCheckoutDraft();
            router.replace("/");
            router.refresh();
          }}
        >
          Гарах
        </Button>
      </div>

      <hr className="border-border" />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="max-w-md">
          <p className="font-semibold">Бүртгэл устгах хүсэлт</p>
          {deletionRequestedAt ? (
            <p className="text-sm text-warning">
              Таны хүсэлтийг хүлээн авсан. Ажилтан тантай холбогдож, бүртгэлийг устгана. Хүсэлтээ цуцлах боломжтой.
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">
              Хүсэлт илгээсний дараа ажилтан шалгаж, тантай холбогдоно. Захиалгын түүх, оноо тань устгагдана.
            </p>
          )}
        </div>
        {deletionRequestedAt ? (
          <Button
            variant="outline"
            size="sm"
            disabled={pending}
            onClick={() =>
              start(async () => {
                const r = await cancelAccountDeletion();
                if ("error" in r) toast.error(r.error);
                else toast.success("Хүсэлт цуцлагдлаа");
              })
            }
          >
            Хүсэлт цуцлах
          </Button>
        ) : (
          <Button variant="ghost" size="sm" className="text-danger" onClick={() => setOpen(true)}>
            Хүсэлт илгээх
          </Button>
        )}
      </div>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="center" title="Бүртгэл устгах хүсэлт">
          <form
            className="flex flex-col gap-4 p-5"
            onSubmit={(e) => {
              e.preventDefault();
              start(async () => {
                const r = await requestAccountDeletion({ reason });
                if ("error" in r) return void toast.error(r.error);
                toast.success("Хүсэлт илгээгдлээ");
                setOpen(false);
                setReason("");
              });
            }}
          >
            <p className="text-[15px] text-muted-foreground">
              Бүртгэл устгагдсаны дараа захиалгын түүх, урамшууллын оноо, хадгалсан хаягуудыг сэргээх боломжгүй.
              Хүлээгдэж буй захиалга байвал эхлээд дуусгана.
            </p>
            <Field label="Шалтгаан (заавал биш)" htmlFor="deletion-reason">
              <Textarea id="deletion-reason" maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
            </Field>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Болих</Button>
              <Button type="submit" variant="danger" disabled={pending}>
                {pending ? "Илгээж байна…" : "Хүсэлт илгээх"}
              </Button>
            </div>
          </form>
        </SheetContent>
      </Sheet>
    </section>
  );
}
