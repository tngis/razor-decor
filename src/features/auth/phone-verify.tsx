"use client";

import { CheckCircle2 } from "lucide-react";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { FieldError, Input, Label } from "@/components/ui/input";
import { MN_PHONE_RE, normalizePhone } from "@/lib/phone";
import { OtpInput } from "./otp-input";
import { ResendButton } from "./resend-timer";

/** `fetch` rejects with an English TypeError when the network is down. */
const message = (e: unknown) => (e instanceof TypeError ? "Сүлжээнд холбогдож чадсангүй. Дахин оролдоно уу." : (e as Error).message);

type Purpose = "guest_checkout" | "cnc" | "track";

/**
 * Guest phone verification. Calls onVerified(phone, token) once the SMS code is confirmed.
 */
export function PhoneVerify({
  purpose,
  phone,
  onPhoneChange,
  token,
  onVerified,
  error: outerError,
}: {
  purpose: Purpose;
  phone: string;
  onPhoneChange: (p: string) => void;
  token: string | null;
  onVerified: (phone: string, token: string) => void;
  /** What the surrounding form has to say about this field. */
  error?: string;
}) {
  const id = useId();
  const [step, setStep] = useState<"phone" | "code">("phone");
  const [code, setCode] = useState("");
  const [sentAt, setSentAt] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const valid = MN_PHONE_RE.test(normalizePhone(phone));

  if (token) {
    return (
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={id}>Утасны дугаар</Label>
        <div className="flex h-11 items-center justify-between rounded border border-border-strong bg-muted px-3.5">
          <span className="font-medium">{normalizePhone(phone)}</span>
          <span className="flex items-center gap-1.5 text-sm font-medium text-success">
            <CheckCircle2 className="size-4" aria-hidden /> Баталгаажсан
          </span>
        </div>
      </div>
    );
  }

  async function send() {
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/otp/send", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ phone, purpose }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error ?? "Алдаа гарлаа. Дахин оролдоно уу.");
      setStep("code");
      setSentAt(Date.now());
      setCode("");
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }

  async function verify(c = code) {
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/otp/verify", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ phone, purpose, code: c }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error ?? "Алдаа гарлаа. Дахин оролдоно уу.");
      onVerified(normalizePhone(phone), body.token);
    } catch (e) {
      setError(message(e));
      setCode("");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={id}>Утасны дугаар</Label>
        <div className="flex gap-2">
          <Input
            id={id}
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            placeholder="9911 2233"
            value={phone}
            onChange={(e) => {
              onPhoneChange(e.target.value);
              setStep("phone");
            }}
            aria-describedby={`${id}-hint`}
            aria-invalid={!!outerError || undefined}
          />
          {step === "phone" ? (
            <Button type="button" variant="outline" onClick={send} disabled={!valid} loading={busy} className="shrink-0">
              Код авах
            </Button>
          ) : null}
        </div>
        <p id={`${id}-hint`} className="text-[13px] text-muted-foreground">
          Захиалгаа хянахад хэрэгтэй тул SMS кодоор баталгаажуулна.
        </p>
      </div>
      {step === "code" ? (
        <div className="flex flex-col gap-2">
          <span className="text-sm">{normalizePhone(phone)} дугаарт илгээсэн 6 оронтой кодыг оруулна уу</span>
          <OtpInput value={code} onChange={setCode} onComplete={verify} invalid={!!error} disabled={busy} />
          <ResendButton onResend={send} startedAt={sentAt} />
        </div>
      ) : null}
      <FieldError>{error ?? outerError}</FieldError>
    </div>
  );
}
