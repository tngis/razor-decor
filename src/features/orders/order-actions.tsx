"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, Textarea } from "@/components/ui/input";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

type Item = { id: string; productName: string; variantLabel: string | null };

export function ReviewDialog({ items, reviewedIds }: { items: Item[]; reviewedIds: string[] }) {
  const router = useRouter();
  const pending = items.filter((i) => !reviewedIds.includes(i.id));
  const [open, setOpen] = useState(false);
  const [itemId, setItemId] = useState(pending[0]?.id ?? "");
  const [rating, setRating] = useState(0);
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  if (!pending.length) return null;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!rating) return toast.error("Од сонгоно уу");
    setBusy(true);
    const { error } = await createClient().rpc("submit_review", {
      p_order_item_id: itemId,
      p_rating: rating,
      p_body: body,
      p_images: [],
    });
    setBusy(false);
    if (error) return toast.error(/duplicate|unique/i.test(error.message) ? "Энэ бараанд үнэлгээ өгсөн байна" : "Илгээж чадсангүй");
    toast.success("Баярлалаа! Үнэлгээ нийтлэгдлээ.");
    setOpen(false);
    router.refresh();
  }

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button>Үнэлгээ өгөх</Button>
      </SheetTrigger>
      <SheetContent side="center" title="Үнэлгээ өгөх">
        <form onSubmit={submit} className="flex flex-col gap-5 p-5">
          {pending.length > 1 ? (
            <Field label="Бараа" htmlFor="review-item">
              <select id="review-item" value={itemId} onChange={(e) => setItemId(e.target.value)} className="h-11 rounded border border-border-strong bg-background px-3">
                {pending.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.productName} {i.variantLabel ? `(${i.variantLabel})` : ""}
                  </option>
                ))}
              </select>
            </Field>
          ) : (
            <p className="font-semibold">{pending[0].productName}</p>
          )}
          <fieldset>
            <legend className="mb-2 text-sm font-semibold">Үнэлгээ</legend>
            <div className="flex gap-1" role="radiogroup">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  role="radio"
                  aria-checked={rating === n}
                  aria-label={`${n} од`}
                  onClick={() => setRating(n)}
                  className={cn("flex size-11 items-center justify-center text-3xl", n <= rating ? "text-foreground" : "text-border-strong")}
                >
                  ★
                </button>
              ))}
            </div>
          </fieldset>
          <Field label="Сэтгэгдэл (заавал биш)" htmlFor="review-body">
            <Textarea id="review-body" value={body} onChange={(e) => setBody(e.target.value)} maxLength={1000} />
          </Field>
          <Button type="submit" size="lg" disabled={busy}>
            Илгээх
          </Button>
        </form>
      </SheetContent>
    </Sheet>
  );
}

export function ReturnDialog({ orderId, items }: { orderId: string; items: Item[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!selected.length) return toast.error("Буцаах бараагаа сонгоно уу");
    if (reason.trim().length < 5) return toast.error("Шалтгаанаа бичнэ үү");
    setBusy(true);
    const supabase = createClient();
    const { data: u } = await supabase.auth.getUser();
    const { error } = await supabase.from("return_requests").insert({ order_id: orderId, user_id: u.user?.id, item_ids: selected, reason: reason.trim() });
    setBusy(false);
    if (error) return toast.error("Илгээж чадсангүй");
    toast.success("Буцаалтын хүсэлт илгээгдлээ. Бид удахгүй холбогдоно.");
    setOpen(false);
    router.refresh();
  }

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="outline">Буцаах хүсэлт</Button>
      </SheetTrigger>
      <SheetContent side="center" title="Буцаах хүсэлт">
        <form onSubmit={submit} className="flex flex-col gap-5 p-5">
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-sm font-semibold">Бараа</legend>
            {items.map((i) => (
              <label key={i.id} className="flex min-h-11 items-center gap-3">
                <input
                  type="checkbox"
                  className="size-5 accent-foreground"
                  checked={selected.includes(i.id)}
                  onChange={(e) => setSelected((s) => (e.target.checked ? [...s, i.id] : s.filter((x) => x !== i.id)))}
                />
                {i.productName} {i.variantLabel ? <span className="text-muted-foreground">({i.variantLabel})</span> : null}
              </label>
            ))}
          </fieldset>
          <Field label="Шалтгаан" htmlFor="return-reason">
            <Textarea id="return-reason" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={1000} />
          </Field>
          <p className="text-[13px] text-muted-foreground">Хувийн тохиргоотой (дугаарын хавтан г.м.) бараа буцаагдахгүй.</p>
          <Button type="submit" size="lg" disabled={busy}>
            Илгээх
          </Button>
        </form>
      </SheetContent>
    </Sheet>
  );
}
