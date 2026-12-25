"use client";

import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/features/admin/ui/button";
import { Separator } from "@/features/admin/ui/card";
import { Dialog, DialogContent } from "@/features/admin/ui/dialog";
import { Field, Input, Textarea } from "@/features/admin/ui/input";
import { offline } from "@/features/admin/ui/offline";
import { CNC_STATUS_LABEL } from "@/features/orders/status";
import type { CncStatus } from "@/types/domain";
import { advanceCnc, sendCncQuote } from "../actions";
import { cncQuoteSchema } from "./schema";

/** The step staff take from each status (the server has the same table). «Санал илгээсэн» waits for the customer. */
const NEXT: Partial<Record<CncStatus, { to: "quoting" | "in_production" | "ready" | "handed_over"; label: string; hint: string; quiet?: boolean }>> = {
  received: { to: "quoting", label: "Үнэ тооцож эхлэх", hint: "Харилцагчид «Үнэ тооцож байна» гэж харагдана.", quiet: true },
  paid: { to: "in_production", label: "Үйлдвэрлэж эхлэх", hint: "Харилцагчид үйлдвэрлэгдэж эхэлснийг мэдэгдэнэ." },
  in_production: { to: "ready", label: "Бэлэн болсон", hint: "Харилцагчид ирж авах боломжтойг мэдэгдэнэ." },
  ready: { to: "handed_over", label: "Хүлээлгэн өгсөн", hint: "Харилцагч захиалгаа хүлээж авсан." },
};

const WAITING: Partial<Record<CncStatus, string>> = {
  quoted: "Харилцагчийн төлбөрийг хүлээж байна. Төлмөгц өөрөө «Төлсөн» болно. Саналын хугацаа дуусвал дахин үнэ илгээж болно.",
  handed_over: "Хүлээлгэн өгсөн тул цаашид төлөв өөрчлөгдөхгүй.",
  rejected: "Татгалзсан хүсэлт. Харилцагчийн хуудсанд шалтгаан нь харагдана.",
};

/** Everything staff can do to a CNC request: price it, move it on, turn it down. */
export function CncControl({ id, status }: { id: string; status: CncStatus }) {
  const [pending, start] = useTransition();
  const [rejecting, setRejecting] = useState(false);
  const canQuote = status === "received" || status === "quoting" || status === "quote_expired";
  const canReject = status === "received" || status === "quoting";
  const next = NEXT[status];

  return (
    <div className="space-y-5">
      {canQuote ? <QuoteForm id={id} /> : null}
      {canQuote && next ? <Separator className="bg-hairline" /> : null}
      {next ? (
        <div className="space-y-1">
          <Button
            variant={next.quiet ? "secondary" : "primary"}
            block
            className="h-11 md:h-10"
            loading={pending}
            onClick={() =>
              start(async () => {
                const r = await advanceCnc(id, next.to).catch(offline);
                if ("error" in r) toast.error(r.error);
                else toast.success(`Төлөв «${CNC_STATUS_LABEL[next.to]}» боллоо.`);
              })
            }
          >
            {next.label}
          </Button>
          <p className="text-xs text-muted-foreground">{next.hint}</p>
        </div>
      ) : null}
      {WAITING[status] ? <p className="rounded-md bg-secondary px-3 py-2 text-sm text-muted-foreground">{WAITING[status]}</p> : null}
      {canReject ? (
        <div className="space-y-1">
          <Button variant="danger" block className="h-11 md:h-10" onClick={() => setRejecting(true)}>
            Татгалзах
          </Button>
          <p className="text-xs text-muted-foreground">Хийх боломжгүй бол. Шалтгаан нь харилцагчийн хуудсанд харагдана.</p>
        </div>
      ) : null}
      <Dialog open={rejecting} onOpenChange={setRejecting}>
        {rejecting ? <RejectDialog id={id} onDone={() => setRejecting(false)} /> : null}
      </Dialog>
    </div>
  );
}

type QuoteField = "amount" | "leadDays" | "validDays" | "note";

function QuoteForm({ id }: { id: string }) {
  const [v, setV] = useState({ amount: "", leadDays: "", validDays: "7", note: "" });
  const [errors, setErrors] = useState<Partial<Record<QuoteField, string>>>({});
  const [pending, start] = useTransition();
  const form = useRef<HTMLFormElement>(null);

  const set = (k: QuoteField, value: string) => {
    setV((s) => ({ ...s, [k]: value }));
    setErrors((e) => ({ ...e, [k]: undefined }));
  };
  const number = (text: string) => (text === "" ? Number.NaN : Number(text));
  const digits = (k: QuoteField) => ({
    id: `quote-${k}`,
    inputMode: "numeric" as const,
    className: "tabular-nums",
    value: v[k],
    "aria-invalid": !!errors[k],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => set(k, e.target.value.replace(/\D/g, "")),
  });

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = cncQuoteSchema.safeParse({ id, amount: number(v.amount), leadDays: number(v.leadDays), validDays: number(v.validDays), note: v.note });
    if (!parsed.success) {
      const next: typeof errors = {};
      for (const issue of parsed.error.issues) next[issue.path[0] as QuoteField] ??= issue.message;
      setErrors(next);
      form.current?.querySelector<HTMLElement>(`#quote-${Object.keys(next)[0]}`)?.focus();
      return;
    }
    start(async () => {
      const r = await sendCncQuote(parsed.data).catch(offline);
      if ("error" in r) return void toast.error(r.error);
      if (r.smsFailed) toast.warning("Санал хадгалагдсан ч SMS явсангүй. Харилцагч руу утсаар мэдэгдээрэй.");
      else toast.success("Үнийн саналыг SMS-ээр илгээлээ.");
    });
  }

  return (
    <form ref={form} onSubmit={submit} noValidate className="space-y-4">
      <h3 className="text-sm font-medium">Үнийн санал илгээх</h3>
      <Field label="Дүн (₮)" htmlFor="quote-amount" error={errors.amount}>
        <Input {...digits("amount")} maxLength={10} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Ажлын өдөр" htmlFor="quote-leadDays" error={errors.leadDays}>
          <Input {...digits("leadDays")} maxLength={3} placeholder="5" />
        </Field>
        <Field label="Хүчинтэй хоног" htmlFor="quote-validDays" error={errors.validDays}>
          <Input {...digits("validDays")} maxLength={2} />
        </Field>
      </div>
      <Field label="Тэмдэглэл" htmlFor="quote-note" error={errors.note} hint="Харилцагч саналтайгаа хамт харна.">
        <Textarea id="quote-note" rows={3} maxLength={1000} value={v.note} onChange={(e) => set("note", e.target.value)} />
      </Field>
      <Button type="submit" block className="h-11 md:h-10" loading={pending}>
        Санал илгээх (SMS)
      </Button>
    </form>
  );
}

function RejectDialog({ id, onDone }: { id: string; onDone: () => void }) {
  const [note, setNote] = useState("");
  const [pending, start] = useTransition();
  return (
    <DialogContent
      title="Хүсэлтээс татгалзах уу?"
      description="Буцаах боломжгүй. Бүртгэлтэй харилцагчид мэдэгдэл очно."
      footer={
        <>
          <Button type="button" variant="secondary" disabled={pending} onClick={onDone}>
            Болих
          </Button>
          <Button type="submit" form="cnc-reject" variant="danger" loading={pending}>
            Татгалзах
          </Button>
        </>
      }
    >
      <form
        id="cnc-reject"
        onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            const r = await advanceCnc(id, "rejected", note.trim()).catch(offline);
            if ("error" in r) return void toast.error(r.error);
            toast.success("Хүсэлтээс татгалзлаа.");
            onDone();
          });
        }}
      >
        <Field label="Шалтгаан" htmlFor="reject-note" hint="Харилцагч энэ шалтгааныг өөрийн хуудсанд харна.">
          <Textarea id="reject-note" rows={3} maxLength={1000} placeholder="Жишээ: 20мм-ээс зузаан ган зүсэх боломжгүй" value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
      </form>
    </DialogContent>
  );
}
