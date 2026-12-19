"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, Textarea } from "@/components/ui/input";
import { updateReturnRequest } from "./actions";
import type { ReturnStatus } from "./labels";

export function ReturnActions({ id, status }: { id: string; status: ReturnStatus }) {
  const [pending, start] = useTransition();
  const [note, setNote] = useState("");

  function run(action: "approve" | "reject" | "complete", success: string) {
    start(async () => {
      const r = await updateReturnRequest(id, action, note.trim() || undefined);
      if ("error" in r) toast.error(r.error);
      else {
        toast.success(success);
        setNote("");
      }
    });
  }

  if (status === "requested") {
    return (
      <div className="flex flex-col gap-4">
        <Field label="Тэмдэглэл / татгалзах шалтгаан" htmlFor="return-note" hint="Татгалзвал шалтгааныг харилцагчид SMS-ээр илгээнэ.">
          <Textarea id="return-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} rows={3} />
        </Field>
        <div className="flex flex-wrap gap-2">
          <Button disabled={pending} onClick={() => confirm("Буцаалтыг зөвшөөрч, харилцагчид SMS илгээх үү?") && run("approve", "Зөвшөөрлөө")}>
            Зөвшөөрөх
          </Button>
          <Button
            variant="outline"
            disabled={pending}
            onClick={() => {
              if (note.trim().length < 3) return toast.error("Татгалзах шалтгаанаа бичнэ үү");
              if (confirm("Буцаалтаас татгалзаж, харилцагчид SMS илгээх үү?")) run("reject", "Татгалзлаа");
            }}
          >
            Татгалзах
          </Button>
        </div>
      </div>
    );
  }

  if (status === "approved") {
    return (
      <div className="flex flex-col gap-3">
        <p className="text-sm text-muted-foreground">
          Бараагаа хүлээн авч, мөнгийг гараар буцаан шилжүүлсний дараа дуусгана уу. Систем мөнгө, үлдэгдэл, оноог автоматаар өөрчлөхгүй.
        </p>
        <Button disabled={pending} onClick={() => confirm("Буцаалтыг дууссан гэж тэмдэглэх үү?") && run("complete", "Дууслаа")}>
          Дуусгах
        </Button>
      </div>
    );
  }

  return null;
}
