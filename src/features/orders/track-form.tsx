"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, FieldError, Input } from "@/components/ui/input";

export function TrackForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="flex w-full max-w-sm flex-col gap-4"
      onSubmit={async (e) => {
        e.preventDefault();
        setError(null);
        setBusy(true);
        const fd = new FormData(e.currentTarget);
        try {
          const res = await fetch("/api/track", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ phone: fd.get("phone"), number: String(fd.get("number")).trim().toUpperCase() }),
          });
          const body = await res.json().catch(() => ({}));
          if (res.ok) router.push(body.url);
          else setError(body.error ?? "Алдаа гарлаа. Дахин оролдоно уу.");
        } catch {
          setError("Сүлжээнд холбогдож чадсангүй. Дахин оролдоно уу.");
        } finally {
          setBusy(false);
        }
      }}
    >
      <Field label="Утасны дугаар" htmlFor="phone">
        <Input id="phone" name="phone" type="tel" inputMode="numeric" autoComplete="tel-national" required placeholder="9911 2233" />
      </Field>
      <Field label="Захиалгын дугаар" htmlFor="number" hint="SMS-ээр ирсэн, жишээ нь RD-261219-00012">
        <Input id="number" name="number" autoComplete="off" autoCapitalize="characters" autoCorrect="off" spellCheck={false} required placeholder="RD-______-_____" className="uppercase" />
      </Field>
      <FieldError>{error}</FieldError>
      <Button size="lg" type="submit" loading={busy}>
        Шалгах
      </Button>
    </form>
  );
}
