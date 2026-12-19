"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/misc";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import type { SavedAddress } from "@/features/checkout/queries";
import { PROVINCES } from "@/features/checkout/schema";
import { createClient } from "@/lib/supabase/client";

export function AddressBook({ addresses }: { addresses: SavedAddress[] }) {
  const router = useRouter();
  const [editing, setEditing] = useState<Partial<SavedAddress> | null>(null);
  const supabase = createClient();

  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const { data: u } = await supabase.auth.getUser();
    const row = {
      user_id: u.user!.id,
      label: String(fd.get("label") || "") || null,
      recipient_name: String(fd.get("recipient_name")),
      phone: String(fd.get("phone")).replace(/\D/g, "").slice(-8),
      province: String(fd.get("province")),
      district: String(fd.get("district")),
      detail: String(fd.get("detail")),
      note: String(fd.get("note") || "") || null,
    };
    const { error } = editing?.id
      ? await supabase.from("addresses").update(row).eq("id", editing.id)
      : await supabase.from("addresses").insert({ ...row, is_default: addresses.length === 0 });
    if (error) return toast.error("Хадгалж чадсангүй");
    setEditing(null);
    router.refresh();
  }

  async function makeDefault(id: string) {
    await supabase.from("addresses").update({ is_default: false }).eq("is_default", true);
    await supabase.from("addresses").update({ is_default: true }).eq("id", id);
    router.refresh();
  }

  async function remove(id: string) {
    if (!confirm("Энэ хаягийг устгах уу?")) return;
    await supabase.from("addresses").delete().eq("id", id);
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-4">
      {addresses.length ? (
        <ul className="grid gap-3 sm:grid-cols-2">
          {addresses.map((a) => (
            <li key={a.id} className="flex flex-col gap-1 rounded border p-4 text-[15px]">
              <span className="font-semibold">
                {a.label ?? "Хаяг"} {a.isDefault ? <span className="ml-1 rounded bg-foreground px-1.5 py-0.5 text-xs text-background">Үндсэн</span> : null}
              </span>
              <span>{a.recipientName} · {a.phone}</span>
              <span className="text-muted-foreground">{a.province}, {a.district}, {a.detail}</span>
              <div className="mt-2 flex flex-wrap gap-1">
                <Button size="sm" variant="ghost" onClick={() => setEditing(a)}>Засах</Button>
                {!a.isDefault ? <Button size="sm" variant="ghost" onClick={() => makeDefault(a.id)}>Үндсэн болгох</Button> : null}
                <Button size="sm" variant="ghost" onClick={() => remove(a.id)}>Устгах</Button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState title="Хадгалсан хаяг алга" description="Хаягаа хадгалбал дараагийн захиалга хурдан болно." />
      )}
      <Button className="self-start" onClick={() => setEditing({})}>Хаяг нэмэх</Button>
      <Sheet open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <SheetContent side="center" title={editing?.id ? "Хаяг засах" : "Хаяг нэмэх"}>
          <form onSubmit={save} className="flex flex-col gap-4 p-5">
            <Field label="Нэр (жишээ нь Гэр, Ажил)" htmlFor="label"><Input id="label" name="label" defaultValue={editing?.label ?? ""} /></Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Хүлээн авагч" htmlFor="recipient_name"><Input id="recipient_name" name="recipient_name" required defaultValue={editing?.recipientName ?? ""} /></Field>
              <Field label="Утас" htmlFor="phone"><Input id="phone" name="phone" type="tel" required pattern="[0-9 ]{8,9}" defaultValue={editing?.phone ?? ""} /></Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Аймаг / дүүрэг" htmlFor="province">
                <Select id="province" name="province" required defaultValue={editing?.province ?? ""}>
                  <option value="">Сонгох</option>
                  {PROVINCES.map((p) => <option key={p}>{p}</option>)}
                </Select>
              </Field>
              <Field label="Сум / хороо" htmlFor="district"><Input id="district" name="district" required defaultValue={editing?.district ?? ""} /></Field>
            </div>
            <Field label="Дэлгэрэнгүй" htmlFor="detail"><Input id="detail" name="detail" required minLength={3} defaultValue={editing?.detail ?? ""} /></Field>
            <Field label="Нэмэлт тайлбар" htmlFor="note"><Input id="note" name="note" defaultValue={editing?.note ?? ""} /></Field>
            <Button type="submit" size="lg">Хадгалах</Button>
          </form>
        </SheetContent>
      </Sheet>
    </div>
  );
}
