"use client";

import { PackageCheck, Undo2 } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/features/admin/ui/button";
import { Separator } from "@/features/admin/ui/card";
import { useConfirm } from "@/features/admin/ui/confirm";
import { Input } from "@/features/admin/ui/input";
import { offline } from "@/features/admin/ui/offline";
import { ORDER_STATUS_LABEL } from "@/features/orders/status";
import { formatDateTime } from "@/lib/format";
import type { OrderStatus } from "@/types/domain";
import { markOrderPaidManually, setOrderStatus } from "../actions";

type Transition = {
  to: OrderStatus;
  label: string;
  hint: string;
  /** Asked before the change; the hint is said there again. */
  confirm?: string;
  tone?: "primary" | "secondary" | "danger";
  superOnly?: boolean;
};

const CANCEL_HINT = "Бараа нөөцөд буцна, ашигласан оноо эргэж, олгосон оноо хасагдана. Мөнгийг гараар буцаана.";
const cancelPaid = (confirm: string): Transition => ({ to: "cancelled", label: "Захиалга цуцлах", hint: CANCEL_HINT, confirm, tone: "danger" });

/** What may follow each status (the SQL enforces the same table). «Бэлдсэн» has its own button above. */
const TRANSITIONS: Partial<Record<OrderStatus, Transition[]>> = {
  pending_payment: [{ to: "cancelled", label: "Захиалга цуцлах", hint: "Нөөцөлсөн бараа чөлөөлөгдөнө.", confirm: "Төлөгдөөгүй захиалгыг цуцлах уу?", tone: "danger" }],
  paid: [
    { to: "shipped", label: "Хүргэлтэд гаргах", hint: "Харилцагчид «хүргэлтэнд гарлаа» SMS очно.", tone: "secondary" },
    cancelPaid("Төлөгдсөн захиалгыг цуцлах уу?"),
  ],
  processing: [{ to: "shipped", label: "Хүргэлтэд гаргах", hint: "Харилцагчид «хүргэлтэнд гарлаа» SMS очно." }, cancelPaid("Төлөгдсөн захиалгыг цуцлах уу?")],
  shipped: [
    { to: "delivered", label: "Хүргэгдсэн гэж бүртгэх", hint: "Харилцагч үнэлгээ өгөх боломжтой болно." },
    {
      to: "processing",
      label: "Хүргэлтээс буцаасан",
      hint: "Хүргэгч барааг буцааж авчирсан (хүлээн аваагүй).",
      confirm: "Хүргэлтээс буцаасан гэж бүртгэх үү?",
      tone: "secondary",
    },
    cancelPaid("Хүргэлтэнд гарсан захиалгыг цуцлах уу?"),
  ],
  delivered: [
    { to: "returned", label: "Буцаалт бүртгэх", hint: "Харилцагч барааг буцаасан.", confirm: "Буцаалт бүртгэх үү?", tone: "secondary" },
    { to: "shipped", label: "Хүргэлт рүү буцаах", hint: "Андуурч бүртгэсэн бол (супер админ).", confirm: "Хүргэгдсэн төлөвийг буцаах уу?", tone: "secondary", superOnly: true },
  ],
};

const ENDED: Partial<Record<OrderStatus, string>> = { cancelled: "цуцлагдсан", returned: "буцаагдсан", delivered: "хүргэгдэж дууссан" };

/** Everything staff can do to the order: prepared, its status, its payment. */
export function OrderStatusControl({
  orderId,
  orderNumber,
  status,
  paid,
  preparedAt,
  superAdmin,
}: {
  orderId: string;
  orderNumber: string;
  status: OrderStatus;
  paid: boolean;
  preparedAt: string | null;
  superAdmin: boolean;
}) {
  const [pending, start] = useTransition();
  const [note, setNote] = useState("");
  const [active, setActive] = useState("");
  const [confirm, confirmDialog] = useConfirm();
  const options = (TRANSITIONS[status] ?? []).filter((t) => !t.superOnly || superAdmin);

  /** One change at a time; the pressed button shows the spinner. */
  function run(key: string, action: () => Promise<{ error: string } | { ok: true; smsFailed?: boolean }>, done: string) {
    setActive(key);
    start(async () => {
      const r = await action().catch(offline);
      if ("error" in r) return void toast.error(r.error);
      toast.success(done);
      if (r.smsFailed) toast.warning("Харилцагчид SMS явсангүй. Утсаар мэдэгдээрэй.");
      // The note went with the change of status; marking paid does not take one.
      if (key !== "paid") setNote("");
    });
  }
  const move = (key: string, to: OrderStatus, done: string) => run(key, () => setOrderStatus(orderId, status, to, note), done);
  const busy = (key: string) => pending && active === key;

  async function change(t: Transition) {
    if (t.confirm) {
      const ok = await confirm({
        title: t.confirm,
        description: note.trim() ? `${t.hint} Тэмдэглэл: ${note.trim()}` : t.hint,
        confirmLabel: t.label,
        destructive: t.tone === "danger",
      });
      if (!ok) return;
    }
    move(t.to, t.to, `Төлөв «${ORDER_STATUS_LABEL[t.to]}» боллоо.`);
  }

  return (
    <div className="space-y-5">
      {confirmDialog}

      {status === "paid" ? (
        <Button
          block
          className="h-11 md:h-10"
          loading={busy("prepare")}
          disabled={pending}
          onClick={() => move("prepare", "processing", `${orderNumber} захиалгыг бэлдсэн гэж тэмдэглэлээ.`)}
        >
          <PackageCheck /> Бэлдсэн гэж тэмдэглэх
        </Button>
      ) : status === "processing" ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="flex items-center gap-1.5 text-sm font-medium text-success">
            <PackageCheck className="size-4" aria-hidden />
            Бэлдсэн{preparedAt ? ` · ${formatDateTime(preparedAt)}` : ""}
          </p>
          <Button
            variant="ghost"
            size="sm"
            loading={busy("prepare")}
            disabled={pending}
            onClick={() => move("prepare", "paid", `${orderNumber} захиалгыг бэлдэгдээгүй болгож буцаалаа.`)}
          >
            <Undo2 /> Буцаах
          </Button>
        </div>
      ) : null}

      <section className="space-y-2">
        <h3 className="text-sm font-medium">Төлөв</h3>
        {options.length === 0 ? (
          <p className="rounded-md bg-secondary px-3 py-2 text-sm text-muted-foreground">
            Захиалга {ENDED[status]} тул цаашид төлөв өөрчлөгдөхгүй. Андуурсан бол супер админд хандана уу.
          </p>
        ) : (
          <>
            <Input value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder="Тэмдэглэл (заавал биш)" aria-label="Төлөв солих тэмдэглэл" />
            <div className="space-y-3">
              {options.map((t) => (
                <div key={t.to} className="space-y-1">
                  <Button variant={t.tone ?? "primary"} block className="h-11 md:h-10" loading={busy(t.to)} disabled={pending} onClick={() => void change(t)}>
                    {t.label}
                  </Button>
                  <p className="text-xs text-muted-foreground">{t.hint}</p>
                </div>
              ))}
            </div>
          </>
        )}
      </section>

      <Separator />

      <section className="space-y-2">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="text-sm font-medium">Төлбөр</h3>
          <span className="text-xs text-muted-foreground">{paid ? "Төлсөн" : "Төлөөгүй"}</span>
        </div>
        {status === "pending_payment" ? (
          <>
            <Button
              variant="secondary"
              block
              className="h-11 md:h-10"
              loading={busy("paid")}
              disabled={pending}
              onClick={async () => {
                const ok = await confirm({
                  title: "Төлсөн гэж тэмдэглэх үү?",
                  description: "Мөнгө орж ирснийг шалгасан эсэхээ нягтална уу. Нөөц хасагдаж, захиалга «Бэлдэх захиалга» жагсаалтад орно.",
                  confirmLabel: "Төлсөн",
                });
                if (ok) run("paid", () => markOrderPaidManually(orderId), "Төлсөн гэж тэмдэглэлээ.");
              }}
            >
              Төлсөн гэж тэмдэглэх
            </Button>
            <p className="text-xs text-muted-foreground">Дансаар эсвэл бэлнээр төлсөн бол гараар тэмдэглэнэ. QPay-ээр төлөгдвөл автоматаар шинэчлэгдэнэ.</p>
          </>
        ) : status === "cancelled" ? (
          paid ? (
            <p className="rounded-md bg-danger/10 px-3 py-2 text-sm text-danger">Захиалга цуцлагдсан ч мөнгө нь буцаагдаагүй бол харилцагчид гараар шилжүүлнэ үү.</p>
          ) : (
            <p className="text-xs text-muted-foreground">Захиалга төлөгдөөгүй цуцлагдсан тул төлбөрийн үйлдэл байхгүй.</p>
          )
        ) : status === "returned" ? (
          <p className="text-xs text-muted-foreground">Буцаасан барааны мөнгийг гараар шилжүүлнэ.</p>
        ) : (
          <p className="text-xs text-muted-foreground">Төлбөр буцаах бол эхлээд захиалгыг цуцалж, эсвэл буцаалт бүртгэж, дараа нь мөнгийг гараар шилжүүлнэ.</p>
        )}
      </section>
    </div>
  );
}
