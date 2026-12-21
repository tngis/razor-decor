"use client";

import { Check, Copy, NotebookPen } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { saveOrderAdminNote } from "../actions";

/** A labelled value with a copy button (✓ for 1.6 s), as on Vonscent's contact card. */
export function CopyRow({ label, value, copyText, multiline }: { label: string; value: React.ReactNode; copyText: string; multiline?: boolean }) {
  const [done, setDone] = useState(false);
  return (
    <div className="flex items-start justify-between gap-3 py-2">
      <div className="flex min-w-0 flex-col">
        <span className="text-xs text-muted-foreground">{label}</span>
        <span className={cn("text-[15px]", multiline && "whitespace-pre-line")}>{value}</span>
      </div>
      <button
        type="button"
        aria-label={`${label} хуулах`}
        className="flex size-9 shrink-0 items-center justify-center rounded hover:bg-muted"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(copyText);
            setDone(true);
            setTimeout(() => setDone(false), 1600);
          } catch {
            toast.error("Хуулж чадсангүй");
          }
        }}
      >
        {done ? <Check className="size-4 text-success" aria-hidden /> : <Copy className="size-4" aria-hidden />}
      </button>
    </div>
  );
}

/** Floating «Тэмдэглэл» button + dialog: one internal note per order, staff only. */
export function AdminNoteButton({ orderId, initial }: { orderId: string; initial: { note: string; updatedAt: string } | null }) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(initial?.note ?? "");
  const [saved, setSaved] = useState(initial?.note ?? "");
  const [pending, start] = useTransition();
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed bottom-5 right-5 z-30 flex items-center gap-2 rounded-full border bg-background px-4 py-3 text-sm font-semibold shadow-lg hover:bg-muted"
      >
        <NotebookPen className="size-4" aria-hidden />
        Тэмдэглэл
        {saved ? <span className="size-2 rounded-full bg-danger" aria-label="тэмдэглэлтэй" /> : null}
      </button>
      <Sheet open={open} onOpenChange={setOpen}>
        {open ? (
          <SheetContent side="center" title="Админы тэмдэглэл" description="Зөвхөн ажилтанд харагдана.">
            <div className="flex flex-col gap-3 p-5">
              <p className="text-sm text-muted-foreground">Зөвхөн ажилтанд харагдана.</p>
              <Textarea rows={6} maxLength={2000} value={value} onChange={(e) => setValue(e.target.value)} placeholder="Хэрэглэгчтэй ярьсан, онцгой хүсэлт гэх мэт" />
              <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                <span>{initial?.updatedAt ? `Сүүлд засварласан: ${formatDateTime(initial.updatedAt)}` : ""}</span>
                <span>{value.length}/2000</span>
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="ghost" onClick={() => setOpen(false)}>
                  Хаах
                </Button>
                <Button
                  disabled={pending || value.trim() === saved.trim()}
                  onClick={() =>
                    start(async () => {
                      const r = await saveOrderAdminNote(orderId, value);
                      if ("error" in r) return void toast.error(r.error);
                      setSaved(value.trim());
                      toast.success(value.trim() ? "Тэмдэглэл хадгалагдлаа" : "Тэмдэглэл устгагдлаа");
                      setOpen(false);
                    })
                  }
                >
                  Хадгалах
                </Button>
              </div>
            </div>
          </SheetContent>
        ) : null}
      </Sheet>
    </>
  );
}

export function PrintButton() {
  return (
    <Button variant="outline" onClick={() => window.print()} className="print:hidden">
      Хэвлэх
    </Button>
  );
}
