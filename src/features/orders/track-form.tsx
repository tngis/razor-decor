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
        const res = await fetch("/api/track", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ phone: fd.get("phone"), number: fd.get("number") }),
        });
        const body = await res.json();
        setBusy(false);
        if (!res.ok) return setError(body.error);
        router.push(body.url);
      }}
    >
      <Field label="Утасны дугаар" htmlFor="phone">
        <Input id="phone" name="phone" type="tel" inputMode="numeric" required placeholder="9911 2233" />
      </Field>
      <Field label="Захиалгын дугаар" htmlFor="number" hint="SMS-ээр ирсэн, жишээ нь RD-261219-00012">
        <Input id="number" name="number" required placeholder="RD-______-_____" className="uppercase" />
      </Field>
      <FieldError>{error}</FieldError>
      <Button size="lg" type="submit" disabled={busy}>
        Шалгах
      </Button>
    </form>
  );
}
