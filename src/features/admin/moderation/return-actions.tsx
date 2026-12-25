"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/features/admin/ui/button";
import { useConfirm, type ConfirmOptions } from "@/features/admin/ui/confirm";
import { Field, Textarea } from "@/features/admin/ui/input";
import { offline } from "@/features/admin/ui/offline";
import { updateReturnRequest } from "./actions";
import type { ReturnStatus } from "./labels";

type Action = "approve" | "reject" | "complete";

const ASK: Record<Action, ConfirmOptions & { done: string }> = {
  approve: { title: "Буцаалтыг зөвшөөрөх үү?", description: "Харилцагчид зөвшөөрсөн тухай SMS очно.", confirmLabel: "Зөвшөөрөх", done: "Буцаалтыг зөвшөөрлөө." },
  reject: { title: "Буцаалтаас татгалзах уу?", confirmLabel: "Татгалзах", destructive: true, done: "Буцаалтаас татгалзлаа." },
  complete: { title: "Буцаалтыг дууссан гэж тэмдэглэх үү?", description: "Барааг хүлээж авч, мөнгийг шилжүүлсэн байх ёстой.", confirmLabel: "Дуусгах", done: "Буцаалт дууслаа." },
};

export function ReturnActions({ id, status }: { id: string; status: ReturnStatus }) {
  const [pending, start] = useTransition();
  const [active, setActive] = useState<Action>();
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [confirm, confirmDialog] = useConfirm();

  async function run(action: Action) {
    const text = note.trim();
    if (action === "reject" && text.length < 3) {
      setError("Татгалзах шалтгаанаа бичнэ үү");
      document.getElementById("return-note")?.focus();
      return;
    }
    const { done, ...ask } = ASK[action];
    if (!(await confirm(action === "reject" ? { ...ask, description: `Харилцагчид SMS очно. Шалтгаан: ${text}` } : ask))) return;
    setActive(action);
    start(async () => {
      const r = await updateReturnRequest(id, action, text || undefined).catch(offline);
      if ("error" in r) return void toast.error(r.error);
      toast.success(done);
      setNote("");
    });
  }

  const button = (action: Action, label: string, hint: string, variant: "primary" | "danger" = "primary") => (
    <div className="space-y-1">
      <Button variant={variant} block className="h-11 md:h-10" loading={pending && active === action} disabled={pending} onClick={() => void run(action)}>
        {label}
      </Button>
      <p className="text-xs text-muted-foreground">{hint}</p>
    </div>
  );

  return (
    <div className="space-y-4">
      {confirmDialog}
      {status === "requested" ? (
        <>
          <Field label="Тэмдэглэл" htmlFor="return-note" error={error} hint="Татгалзвал шалтгаанаа заавал бичнэ.">
            <Textarea
              id="return-note"
              rows={3}
              maxLength={1000}
              value={note}
              aria-invalid={!!error}
              onChange={(e) => {
                setNote(e.target.value);
                setError("");
              }}
            />
          </Field>
          {button("approve", "Зөвшөөрөх", "Харилцагчид зөвшөөрсөн тухай SMS очно.")}
          {button("reject", "Татгалзах", "Шалтгаан нь харилцагчид SMS-ээр очно.", "danger")}
        </>
      ) : status === "approved" ? (
        button("complete", "Дуусгах", "Барааг хүлээн авч, мөнгийг гараар шилжүүлсний дараа дарна.")
      ) : (
        <p className="rounded-md bg-secondary px-3 py-2 text-sm text-muted-foreground">
          {status === "completed" ? "Буцаалт дууссан." : "Буцаалтаас татгалзсан."} Цаашид төлөв өөрчлөгдөхгүй.
        </p>
      )}
    </div>
  );
}
