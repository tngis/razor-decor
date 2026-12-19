"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/input";
import { adjustPoints } from "./actions";
import { formatDelta, formatPoints } from "./labels";

export function PointsAdjustForm({ userId, balance }: { userId: string; balance: number }) {
  const [pending, start] = useTransition();
  const [delta, setDelta] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string>();
  const n = Number(delta);
  const valid = delta.trim() !== "" && Number.isInteger(n) && n !== 0;
  const after = valid ? balance + n : balance;

  return (
    <form
      className="flex flex-col gap-4 rounded border p-5"
      onSubmit={(e) => {
        e.preventDefault();
        setError(undefined);
        if (!valid) return setError("Оноо 0-ээс ялгаатай бүхэл тоо байна");
        if (after < 0) return setError(`Үлдэгдэл хүрэлцэхгүй: одоо ${formatPoints(balance)} оноотой`);
        if (!confirm(`${formatDelta(n)} оноо ${n > 0 ? "нэмэх" : "хасах"} уу?`)) return;
        start(async () => {
          const r = await adjustPoints({ userId, delta: n, note });
          if ("error" in r) {
            setError(r.error);
            toast.error(r.error);
          } else {
            toast.success("Оноо шинэчлэгдлээ");
            setDelta("");
            setNote("");
          }
        });
      }}
    >
      <h2 className="text-xl font-semibold">Оноо залруулах</h2>
      <Field label="Оноо (+ нэмэх, − хасах)" htmlFor="delta" hint={valid ? `Залруулсны дараа: ${formatPoints(after)} оноо` : `Одоогийн үлдэгдэл: ${formatPoints(balance)}`} error={error}>
        <Input id="delta" inputMode="numeric" placeholder="жишээ: 500 эсвэл -200" value={delta} onChange={(e) => setDelta(e.target.value.trim())} required aria-invalid={!!error || undefined} />
      </Field>
      <Field label="Шалтгаан" htmlFor="note" hint="Харилцагчийн онооны түүхэнд харагдана">
        <Textarea id="note" value={note} onChange={(e) => setNote(e.target.value)} required minLength={3} maxLength={500} rows={2} />
      </Field>
      <Button type="submit" disabled={pending || !valid || note.trim().length < 3}>
        {pending ? "Хадгалж байна…" : "Хадгалах"}
      </Button>
    </form>
  );
}
