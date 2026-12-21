"use client";

import { MapPin, Pencil, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/misc";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { addressTitle, type ShipAddress } from "@/features/checkout/address";
import { AddressDialog } from "@/features/checkout/components/address-dialog";
import type { SavedAddress } from "@/features/checkout/queries";
import type { ShippingSettings } from "@/lib/geo/zone";
import { createClient } from "@/lib/supabase/client";

/**
 * Address book (Vonscent style): the dialog asks only for the place; recipient
 * name and phone come from the profile and can be changed per order at checkout.
 */
export function AddressBook({
  addresses,
  profile,
  shipping,
}: {
  addresses: SavedAddress[];
  profile: { name: string; phone: string };
  shipping: ShippingSettings;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState<SavedAddress | "new" | null>(null);
  const [deleting, setDeleting] = useState<SavedAddress | null>(null);
  const [busy, setBusy] = useState(false);
  const supabase = createClient();

  async function save(a: ShipAddress) {
    const { data: u } = await supabase.auth.getUser();
    if (!u.user) return void toast.error("Нэвтэрнэ үү");
    const row = { label: a.district || a.city, province: a.city, district: a.district, khoroo: a.khoroo, detail: a.detail };
    const { error } =
      editing && editing !== "new"
        ? await supabase.from("addresses").update(row).eq("id", editing.id)
        : await supabase.from("addresses").insert({
            ...row,
            user_id: u.user.id,
            recipient_name: profile.name || "Хүлээн авагч",
            phone: profile.phone,
            is_default: addresses.length === 0,
          });
    if (error) return void toast.error("Хадгалж чадсангүй");
    toast.success(editing === "new" ? "Хаяг нэмэгдлээ" : "Хаяг шинэчлэгдлээ");
    setEditing(null);
    router.refresh();
  }

  async function makeDefault(id: string) {
    const off = await supabase.from("addresses").update({ is_default: false }).eq("is_default", true);
    const on = off.error ? off : await supabase.from("addresses").update({ is_default: true }).eq("id", id);
    if (on.error) toast.error("Өөрчилж чадсангүй");
    else toast.success("Үндсэн хаяг солигдлоо");
    router.refresh();
  }

  async function remove(a: SavedAddress) {
    setBusy(true);
    const { error } = await supabase.from("addresses").delete().eq("id", a.id);
    setBusy(false);
    setDeleting(null);
    if (error) return void toast.error("Устгаж чадсангүй");
    toast.success("Хаяг устгагдлаа");
    router.refresh();
  }

  const current = editing && editing !== "new" ? editing : null;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">{addresses.length} хаяг</p>
        <Button size="sm" variant="secondary" onClick={() => setEditing("new")}>
          <Plus aria-hidden /> Нэмэх
        </Button>
      </div>

      {addresses.length ? (
        <ul className="grid gap-3 sm:grid-cols-2">
          {addresses.map((a) => (
            <li key={a.id} className="flex flex-col gap-2 rounded border p-4 text-[15px]">
              <div className="flex items-start justify-between gap-2">
                <span className="flex items-start gap-2 font-semibold">
                  <MapPin className="mt-0.5 size-4 shrink-0" aria-hidden />
                  <span>
                    {a.city}, {addressTitle({ district: a.district, khoroo: a.khoroo })}
                    {a.isDefault ? <span className="ml-2 rounded bg-foreground px-1.5 py-0.5 text-xs text-background">Үндсэн хаяг</span> : null}
                  </span>
                </span>
                <span className="flex shrink-0">
                  <Button size="icon" variant="ghost" aria-label="Засах" onClick={() => setEditing(a)}>
                    <Pencil aria-hidden />
                  </Button>
                  <Button size="icon" variant="ghost" aria-label="Устгах" onClick={() => setDeleting(a)}>
                    <Trash2 aria-hidden />
                  </Button>
                </span>
              </div>
              {a.detail ? <span className="text-muted-foreground">{a.detail}</span> : null}
              <span className="text-sm text-muted-foreground">
                {a.recipientName} · {a.phone}
              </span>
              {!a.isDefault ? (
                <Button size="sm" variant="ghost" className="self-start px-0 underline" onClick={() => makeDefault(a.id)}>
                  Үндсэн хаяг болгох
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          title="Хадгалсан хаяг алга"
          description="Нэг удаа хадгалсан хаяг checkout дээр сонголтоор гарч ирнэ."
          action={<Button onClick={() => setEditing("new")}>Шинэ хаяг нэмэх</Button>}
        />
      )}

      <AddressDialog
        open={editing !== null}
        onOpenChange={(o) => !o && setEditing(null)}
        title={current ? "Хаяг засах" : "Шинэ хаяг нэмэх"}
        initial={current ? { city: current.city, district: current.district, khoroo: current.khoroo, detail: current.detail } : null}
        shipping={shipping}
        onSubmit={save}
      />

      <Sheet open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        {deleting ? (
          <SheetContent side="center" title="Хаягаа устгах уу?">
            <div className="flex flex-col gap-4 p-5">
              <p className="text-[15px] text-muted-foreground">Энэ үйлдлийг буцаах боломжгүй.</p>
              <div className="flex justify-end gap-2">
                <Button variant="ghost" onClick={() => setDeleting(null)}>
                  Болих
                </Button>
                <Button variant="danger" disabled={busy} onClick={() => remove(deleting)}>
                  Устгах
                </Button>
              </div>
            </div>
          </SheetContent>
        ) : null}
      </Sheet>
    </div>
  );
}
