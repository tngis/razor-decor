"use client";

import { CheckCircle2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, FieldError, Input, Textarea } from "@/components/ui/input";

export function CustomRequestForm() {
  const [type, setType] = useState<"custom_size" | "wholesale">("custom_size");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  if (sent) {
    return (
      <div className="flex flex-col items-center gap-3 rounded bg-muted p-10 text-center">
        <CheckCircle2 className="size-12" strokeWidth={1.5} aria-hidden />
        <p className="text-xl font-semibold">Хүсэлт илгээгдлээ</p>
        <p className="text-muted-foreground">Бид 1–2 хоногт холбогдоно.</p>
      </div>
    );
  }

  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={async (e) => {
        e.preventDefault();
        setError(null);
        setBusy(true);
        const fd = new FormData(e.currentTarget);
        const res = await fetch("/api/custom-requests", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            type,
            name: fd.get("name"),
            organization: fd.get("organization") || undefined,
            phone: fd.get("phone"),
            description: fd.get("description"),
            website: fd.get("website") || undefined,
          }),
        });
        const body = await res.json();
        setBusy(false);
        if (!res.ok) return setError(body.error);
        setSent(true);
      }}
    >
      <fieldset className="flex gap-2">
        <legend className="mb-2 text-sm font-semibold">Хүсэлтийн төрөл</legend>
        {(
          [
            ["custom_size", "Тусгай хэмжээ"],
            ["wholesale", "Бөөний захиалга"],
          ] as const
        ).map(([k, label]) => (
          <label key={k} className={`flex min-h-11 cursor-pointer items-center gap-2 rounded border px-4 ${type === k ? "border-foreground" : "border-border-strong"}`}>
            <input type="radio" name="type" checked={type === k} onChange={() => setType(k)} className="accent-foreground" />
            {label}
          </label>
        ))}
      </fieldset>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Нэр" htmlFor="name"><Input id="name" name="name" required autoComplete="name" /></Field>
        <Field label="Байгууллага (заавал биш)" htmlFor="organization"><Input id="organization" name="organization" autoComplete="organization" /></Field>
      </div>
      <Field label="Утас" htmlFor="phone"><Input id="phone" name="phone" type="tel" required inputMode="numeric" /></Field>
      <Field label="Тайлбар" htmlFor="description" hint="Юу хийлгэх, хэмжээ, тоо ширхэг, хугацаа"><Textarea id="description" name="description" required minLength={10} rows={5} /></Field>
      <input name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
      <FieldError>{error}</FieldError>
      <Button type="submit" size="lg" disabled={busy} className="self-start">Илгээх</Button>
    </form>
  );
}
