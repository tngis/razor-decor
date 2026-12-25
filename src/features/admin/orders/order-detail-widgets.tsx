"use client";

import { Printer, StickyNote } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/features/admin/ui/button";
import { Dialog, DialogContent } from "@/features/admin/ui/dialog";
import { Textarea } from "@/features/admin/ui/input";
import { offline } from "@/features/admin/ui/offline";
import { formatDateTime } from "@/lib/format";
import { saveOrderAdminNote } from "../actions";

const NOTE_MAX = 2000;

/** «Тэмдэглэл», always at the bottom right: one internal note per order, staff only. Filled while there is one. */
export function AdminNoteButton({ orderId, note, updatedAt }: { orderId: string; note: string; updatedAt: string | null }) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(note);
  const [pending, start] = useTransition();
  return (
    <>
      <Button
        type="button"
        variant={note ? "primary" : "secondary"}
        aria-label={note ? "Админы тэмдэглэл (тэмдэглэлтэй)" : "Админы тэмдэглэл"}
        onClick={() => {
          setValue(note);
          setOpen(true);
        }}
        className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-4 z-30 h-12 rounded-full px-4 shadow-lift lg:right-8 [&_svg]:size-5"
      >
        <span className="relative">
          <StickyNote aria-hidden />
          {note ? <span aria-hidden className="absolute -right-1 -top-1 size-2.5 rounded-full bg-danger ring-2 ring-cta" /> : null}
        </span>
        Тэмдэглэл
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        {open ? (
          <DialogContent
            title="Админы тэмдэглэл"
            description="Зөвхөн ажилтанд харагдана."
            footer={
              <div className="flex w-full items-center justify-between gap-3">
                <p className="text-xs text-muted-foreground">{updatedAt ? `Сүүлд засварласан: ${formatDateTime(updatedAt)}` : "Тэмдэглэл хараахан байхгүй."}</p>
                <Button
                  loading={pending}
                  disabled={value.trim() === note.trim()}
                  onClick={() =>
                    start(async () => {
                      const r = await saveOrderAdminNote(orderId, value).catch(offline);
                      if ("error" in r) return void toast.error(r.error);
                      toast.success(value.trim() ? "Тэмдэглэл хадгалагдлаа." : "Тэмдэглэл устлаа.");
                      setOpen(false);
                    })
                  }
                >
                  Хадгалах
                </Button>
              </div>
            }
          >
            <Textarea
              rows={5}
              maxLength={NOTE_MAX}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              aria-label="Админы тэмдэглэл"
              placeholder="Ж: Харилцагчтай ярьсан, орой 6 цагаас хойш хүлээж авна."
            />
          </DialogContent>
        ) : null}
      </Dialog>
    </>
  );
}

export function PrintButton() {
  return (
    <Button onClick={() => window.print()} className="print:hidden">
      <Printer /> Хэвлэх
    </Button>
  );
}
