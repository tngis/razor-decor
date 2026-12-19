"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { FieldError, Input, Label } from "@/components/ui/input";
import { isSupabaseConfigured } from "@/lib/env";
import { MN_PHONE_RE, normalizePhone, toE164 } from "@/lib/phone";
import { createClient } from "@/lib/supabase/client";
import { OtpInput } from "./otp-input";
import { ResendButton } from "./resend-timer";

function authError(message: string) {
  if (/expired/i.test(message)) return "Кодын хугацаа дууссан. Дахин илгээнэ үү.";
  if (/invalid|token/i.test(message)) return "Код буруу байна";
  if (/rate|too many|security purposes/i.test(message)) return "Хэт олон оролдлого. Түр хүлээгээд дахин оролдоно уу.";
  return "Алдаа гарлаа. Дахин оролдоно уу.";
}

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next")?.startsWith("/") ? params.get("next")! : "/account";
  const ids = { phone: useId(), name: useId(), terms: useId() };

  const [step, setStep] = useState<"phone" | "code" | "profile">("phone");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [terms, setTerms] = useState(false);
  const [sentAt, setSentAt] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function send() {
    setError(null);
    if (!MN_PHONE_RE.test(normalizePhone(phone))) return setError("Утасны дугаар 8 оронтой байна");
    if (!isSupabaseConfigured) return setError("Demo горим: Supabase тохируулаагүй байна");
    setBusy(true);
    const { error: e } = await createClient().auth.signInWithOtp({ phone: toE164(phone) });
    setBusy(false);
    if (e) return setError(authError(e.message));
    setStep("code");
    setSentAt(Date.now());
    setCode("");
  }

  async function verify(c = code) {
    setError(null);
    setBusy(true);
    const supabase = createClient();
    const { data, error: e } = await supabase.auth.verifyOtp({ phone: toE164(phone), token: c, type: "sms" });
    if (e || !data.user) {
      setBusy(false);
      setCode("");
      return setError(authError(e?.message ?? ""));
    }
    const { data: profile } = await supabase.from("profiles").select("full_name").eq("id", data.user.id).single();
    setBusy(false);
    if (!profile?.full_name) return setStep("profile");
    router.replace(next);
    router.refresh();
  }

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (name.trim().length < 2) return setError("Нэрээ оруулна уу");
    if (!terms) return setError("Үйлчилгээний нөхцөлийг зөвшөөрнө үү");
    setBusy(true);
    const supabase = createClient();
    const { data } = await supabase.auth.getUser();
    const { error: err } = await supabase.from("profiles").update({ full_name: name.trim() }).eq("id", data.user!.id);
    setBusy(false);
    if (err) return setError("Хадгалж чадсангүй");
    router.replace(next);
    router.refresh();
  }

  return (
    <div className="flex w-full max-w-sm flex-col gap-6">
      {step === "phone" ? (
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
        >
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={ids.phone}>Утасны дугаар</Label>
            <Input id={ids.phone} type="tel" inputMode="numeric" autoComplete="tel-national" placeholder="9911 2233" value={phone} onChange={(e) => setPhone(e.target.value)} autoFocus />
            <p className="text-[13px] text-muted-foreground">Бүртгэлгүй бол автоматаар бүртгэнэ. Өмнө нь энэ дугаараар хийсэн захиалгууд тань холбогдоно.</p>
          </div>
          <FieldError>{error}</FieldError>
          <Button size="lg" type="submit" disabled={busy}>
            Код авах
          </Button>
        </form>
      ) : null}

      {step === "code" ? (
        <div className="flex flex-col gap-4">
          <p className="text-[15px]">
            <strong>{normalizePhone(phone)}</strong> дугаарт илгээсэн 6 оронтой кодыг оруулна уу.{" "}
            <button type="button" className="underline underline-offset-4" onClick={() => setStep("phone")}>
              Дугаар солих
            </button>
          </p>
          <OtpInput value={code} onChange={setCode} onComplete={verify} invalid={!!error} disabled={busy} />
          <FieldError>{error}</FieldError>
          <ResendButton onResend={send} startedAt={sentAt} />
        </div>
      ) : null}

      {step === "profile" ? (
        <form className="flex flex-col gap-4" onSubmit={saveProfile}>
          <p className="text-[15px]">Тавтай морил! Нэрээ оруулаад бүртгэлээ дуусгана уу.</p>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={ids.name}>Нэр</Label>
            <Input id={ids.name} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} autoFocus />
          </div>
          <label htmlFor={ids.terms} className="flex gap-3 text-sm">
            <input id={ids.terms} type="checkbox" checked={terms} onChange={(e) => setTerms(e.target.checked)} className="mt-0.5 size-5 accent-foreground" />
            <span>
              <Link href="/terms" target="_blank" className="underline">Үйлчилгээний нөхцөл</Link>,{" "}
              <Link href="/privacy" target="_blank" className="underline">нууцлалын бодлогыг</Link> зөвшөөрч байна
            </span>
          </label>
          <FieldError>{error}</FieldError>
          <Button size="lg" type="submit" disabled={busy}>
            Бүртгэл дуусгах
          </Button>
        </form>
      ) : null}
    </div>
  );
}
