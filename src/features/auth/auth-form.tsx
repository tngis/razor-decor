"use client";

import { Check } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Fragment, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/input";
import { isSupabaseConfigured } from "@/lib/env";
import { MN_PHONE_RE, toE164 } from "@/lib/phone";
import { safeNext } from "@/lib/safe-next";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { AuthDigits, phoneDigits } from "./auth-digits";
import { ResendButton } from "./resend-timer";

type Mode = "login" | "register" | "forgot";
type Errors = { name?: string; phone?: string; terms?: string; passcode?: string; form?: string };

const COPY: Record<Mode, { title: string; subtitle: string; cta: string }> = {
  login: { title: "Нэвтрэх", subtitle: "Утасны дугаар, нууц кодоо оруулна уу", cta: "Нэвтрэх" },
  register: { title: "Бүртгүүлэх", subtitle: "Худалдан авалт бүрээс 1% оноо цуглуулаарай", cta: "Код авах" },
  forgot: { title: "Нууц код сэргээх", subtitle: "Дугаараа баталгаажуулж, шинэ нууц код тохируулна", cta: "Код авах" },
};

const NETWORK_ERROR = "Сүлжээнд холбогдож чадсангүй. Дахин оролдоно уу.";
const PHONE_ERROR = "Утасны дугаар 8 оронтой байна";

function authError(message: string) {
  if (/expired/i.test(message)) return "Код буруу эсвэл хугацаа нь дууссан байна.";
  if (/invalid|token/i.test(message)) return "Код буруу байна";
  if (/rate|too many|security purposes/i.test(message)) return "Хэт олон оролдлого. Түр хүлээгээд дахин оролдоно уу.";
  if (/fetch|network|load failed/i.test(message)) return NETWORK_ERROR;
  return "Алдаа гарлаа. Дахин оролдоно уу.";
}

async function post(url: string, body: unknown): Promise<{ ok: boolean; error?: string; code?: string }> {
  try {
    const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, error: data.error ?? "Алдаа гарлаа. Дахин оролдоно уу.", code: data.code };
  } catch {
    return { ok: false, error: NETWORK_ERROR };
  }
}

/** The number typed on one page, still there after switching to another. In memory only. */
let carriedPhone = "";

/**
 * A full page load rather than router.push: the router may have cached the
 * redirect that sent a signed-out visitor here, and would bounce them straight
 * back (vercel/next.js#88937). `replace` keeps the sign-in page out of Back.
 */
function enterSite(next: string) {
  window.location.replace(next);
}

/**
 * Phone + 4-digit passcode (Vonscent). Signing in needs no SMS; registering
 * and resetting prove the phone with an SMS code first, then set the passcode.
 */
export function AuthForm({ mode }: { mode: Mode }) {
  const params = useSearchParams();
  const rawNext = params.get("next");
  const next = safeNext(rawNext, "/account");
  const to = (path: string) => `${path}${rawNext ? `?next=${encodeURIComponent(next)}` : ""}`;
  const copy = COPY[mode];
  const id = useId();

  const [step, setStep] = useState<"start" | "code" | "passcode">("start");
  const [phone, setPhone] = useState(carriedPhone);
  const [name, setName] = useState("");
  const [terms, setTerms] = useState(false);
  const [code, setCode] = useState("");
  const [passcode, setPasscode] = useState("");
  const [repeat, setRepeat] = useState("");
  const [sentAt, setSentAt] = useState(0);
  const [errors, setErrors] = useState<Errors>({});
  const [unknown, setUnknown] = useState(false);
  /** Stays on after success, until the new page takes over. */
  const [busy, setBusy] = useState(false);
  const passcodeRef = useRef<HTMLInputElement>(null);
  const repeatRef = useRef<HTMLInputElement>(null);

  const clear = (...keys: (keyof Errors)[]) => setErrors((e) => keys.reduce((x, k) => ({ ...x, [k]: undefined }), e));

  async function login(pass = passcode) {
    if (busy) return;
    if (!MN_PHONE_RE.test(phone)) {
      setErrors({ phone: PHONE_ERROR });
      return document.getElementById(`${id}-phone`)?.focus();
    }
    if (pass.length < 4) {
      setErrors({ passcode: "4 оронтой нууц кодоо оруулна уу" });
      return passcodeRef.current?.focus();
    }
    setErrors({});
    setBusy(true);
    const r = await post("/api/auth/login", { phone, passcode: pass });
    if (r.ok) return enterSite(next);
    setBusy(false);
    setPasscode("");
    setErrors({ form: r.error });
    // Once the field is enabled again.
    requestAnimationFrame(() => passcodeRef.current?.focus());
  }

  async function sendCode() {
    if (busy) return;
    setUnknown(false);
    const found: Errors = {
      name: mode === "register" && name.trim().length < 2 ? "Нэрээ оруулна уу" : undefined,
      phone: MN_PHONE_RE.test(phone) ? undefined : PHONE_ERROR,
      terms: mode === "register" && !terms ? "Үйлчилгээний нөхцөлийг зөвшөөрнө үү" : undefined,
    };
    setErrors(found);
    const bad = (["name", "phone", "terms"] as const).find((k) => found[k]);
    if (bad) return document.getElementById(`${id}-${bad}`)?.focus();
    if (!isSupabaseConfigured) return setErrors({ form: "Demo горим: Supabase тохируулаагүй байна" });
    setBusy(true);
    const { error } = await createClient().auth.signInWithOtp({ phone: toE164(phone), options: { shouldCreateUser: mode === "register" } });
    setBusy(false);
    if (error) {
      if (mode === "forgot" && (error.code === "otp_disabled" || /signups not allowed/i.test(error.message))) return setUnknown(true);
      return setErrors({ form: authError(error.message) });
    }
    setStep("code");
    setSentAt(Date.now());
    setCode("");
  }

  async function verifyCode(token: string) {
    setErrors({});
    setBusy(true);
    const { data, error } = await createClient().auth.verifyOtp({ phone: toE164(phone), token, type: "sms" });
    setBusy(false);
    if (error || !data.user) {
      setCode("");
      return setErrors({ form: authError(error?.message ?? "") });
    }
    setStep("passcode");
  }

  async function savePasscode(again = repeat) {
    if (busy) return;
    if (passcode.length < 4) {
      setErrors({ passcode: "4 оронтой нууц код зохионо уу" });
      return passcodeRef.current?.focus();
    }
    if (again !== passcode) {
      setRepeat("");
      setErrors({ passcode: "Нууц код хоорондоо таарахгүй байна" });
      return repeatRef.current?.focus();
    }
    setErrors({});
    setBusy(true);
    const r = await post("/api/auth/passcode", { passcode, ...(mode === "register" ? { fullName: name.trim() } : {}) });
    if (r.ok) return enterSite(next);
    setBusy(false);
    setErrors({ form: r.error });
    if (r.code === "OTP_REQUIRED") setStep("start");
  }

  const phoneField = (
    <Labelled label="Утасны дугаар" htmlFor={`${id}-phone`} error={errors.phone}>
      <AuthDigits
        joined
        id={`${id}-phone`}
        name="phone"
        length={8}
        value={phone}
        clean={phoneDigits}
        autoComplete="tel-national"
        invalid={!!errors.phone}
        onChange={(v) => {
          carriedPhone = v;
          setPhone(v);
          setUnknown(false);
          clear("phone", "form");
        }}
        onComplete={mode === "login" ? () => passcodeRef.current?.focus() : undefined}
      />
    </Labelled>
  );

  if (step === "code") {
    return (
      <div key="code" className="flex animate-rise flex-col gap-6">
        <Steps now={2} />
        <Heading title="SMS кодоо оруулна уу">
          <span className="font-semibold tabular-nums text-foreground">{phone.replace(/(\d{4})(?=\d)/, "$1 ")}</span> дугаарт илгээлээ ·{" "}
          <button
            type="button"
            className="py-2 font-medium text-foreground"
            onClick={() => {
              setErrors({});
              setStep("start");
            }}
          >
            Солих
          </button>
        </Heading>
        <AuthDigits
          length={6}
          value={code}
          autoComplete="one-time-code"
          aria-label="Баталгаажуулах код"
          focusWhenEmpty
          disabled={busy}
          invalid={!!errors.form}
          onChange={(v) => {
            setCode(v);
            // Typing again: the last attempt's error no longer applies.
            if (v) setErrors({});
          }}
          onComplete={verifyCode}
        />
        <Status error={errors.form}>{busy ? "Шалгаж байна…" : "6 оронтой код · 5 минут хүчинтэй"}</Status>
        <ResendButton onResend={sendCode} startedAt={sentAt} />
      </div>
    );
  }

  if (step === "passcode") {
    return (
      <form
        key="passcode"
        noValidate
        className="flex animate-rise flex-col gap-6"
        onSubmit={(e) => {
          e.preventDefault();
          void savePasscode();
        }}
      >
        <Steps now={3} />
        <Heading title="Нууц код зохионо уу">Дараа нь энэ 4 оронтой кодоор нэвтэрнэ</Heading>
        <Labelled label="Шинэ нууц код" htmlFor={`${id}-new`}>
          <AuthDigits
            mask
            id={`${id}-new`}
            length={4}
            value={passcode}
            autoComplete="off"
            focusWhenEmpty
            fieldRef={passcodeRef}
            disabled={busy}
            onChange={(v) => {
              setPasscode(v);
              clear("passcode", "form");
            }}
            onComplete={() => repeatRef.current?.focus()}
          />
        </Labelled>
        <Labelled label="Нууц код давтах" htmlFor={`${id}-repeat`} error={errors.passcode}>
          <AuthDigits
            mask
            id={`${id}-repeat`}
            length={4}
            value={repeat}
            autoComplete="off"
            fieldRef={repeatRef}
            disabled={busy}
            invalid={!!errors.passcode}
            onChange={(v) => {
              setRepeat(v);
              if (v) clear("passcode", "form");
            }}
            onComplete={(v) => void savePasscode(v)}
          />
        </Labelled>
        <Status error={errors.form} />
        <Submit busy={busy}>{mode === "register" ? "Бүртгүүлэх" : "Нууц код солих"}</Submit>
      </form>
    );
  }

  if (mode === "login") {
    return (
      <form
        noValidate
        className="flex flex-col gap-6"
        onSubmit={(e) => {
          e.preventDefault();
          void login();
        }}
      >
        <Heading title={copy.title}>{copy.subtitle}</Heading>
        {phoneField}
        <Labelled
          label="Нууц код"
          htmlFor={`${id}-passcode`}
          error={errors.passcode}
          aside={
            <Link href={to("/forgot-password")} className="-my-3 py-3 text-sm text-muted-foreground transition-colors hover:text-foreground">
              Мартсан?
            </Link>
          }
        >
          <AuthDigits
            mask
            id={`${id}-passcode`}
            length={4}
            value={passcode}
            autoComplete="off"
            fieldRef={passcodeRef}
            disabled={busy}
            invalid={!!errors.passcode || !!errors.form}
            onChange={(v) => {
              setPasscode(v);
              if (v) clear("passcode", "form");
            }}
            onComplete={(v) => void login(v)}
          />
        </Labelled>
        <Status error={errors.form} />
        <Submit busy={busy}>{copy.cta}</Submit>
        <Switch ask="Бүртгэлгүй юу?" href={to("/register")}>
          Бүртгүүлэх
        </Switch>
      </form>
    );
  }

  return (
    <form
      noValidate
      className="flex flex-col gap-6"
      onSubmit={(e) => {
        e.preventDefault();
        void sendCode();
      }}
    >
      <Steps now={1} />
      <Heading title={copy.title}>{copy.subtitle}</Heading>
      {mode === "register" ? (
        <Labelled label="Нэр" htmlFor={`${id}-name`} error={errors.name}>
          <input
            id={`${id}-name`}
            autoComplete="name"
            enterKeyHint="next"
            maxLength={120}
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              clear("name");
            }}
            aria-invalid={!!errors.name || undefined}
            className="h-13 w-full rounded-md bg-foreground/7 px-4 text-[17px] outline-none! transition-shadow duration-150 focus:shadow-[inset_0_0_0_1.5px_var(--muted-foreground)] aria-invalid:shadow-[inset_0_0_0_1.5px_var(--danger)]"
          />
        </Labelled>
      ) : null}
      {phoneField}
      {mode === "register" ? (
        <div className="flex flex-col gap-2">
          <label htmlFor={`${id}-terms`} className="flex cursor-pointer gap-3 text-sm leading-relaxed text-muted-foreground">
            <input
              id={`${id}-terms`}
              type="checkbox"
              checked={terms}
              onChange={(e) => {
                setTerms(e.target.checked);
                clear("terms");
              }}
              className="mt-0.5 size-5 shrink-0 accent-foreground"
            />
            <span>
              <Link href="/terms" target="_blank" className="text-foreground underline underline-offset-4">Үйлчилгээний нөхцөл</Link>,{" "}
              <Link href="/privacy" target="_blank" className="text-foreground underline underline-offset-4">нууцлалын бодлогыг</Link> зөвшөөрч байна
            </span>
          </label>
          <FieldError>{errors.terms}</FieldError>
        </div>
      ) : null}
      {unknown ? (
        <p role="alert" className="rounded-md bg-foreground/7 px-4 py-3 text-center text-sm leading-relaxed">
          Энэ дугаар бүртгэлгүй байна.{" "}
          <Link href={to("/register")} className="font-semibold underline underline-offset-4">
            Бүртгүүлэх
          </Link>
        </p>
      ) : null}
      <Status error={errors.form} />
      <Submit busy={busy}>{copy.cta}</Submit>
      <Switch ask={mode === "register" ? "Бүртгэлтэй юу?" : "Нууц кодоо санасан уу?"} href={to("/login")}>
        Нэвтрэх
      </Switch>
    </form>
  );
}

function Heading({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5 text-center">
      <h1 className="text-[30px] font-semibold leading-tight">{title}</h1>
      <p className="text-sm leading-relaxed text-muted-foreground">{children}</p>
    </div>
  );
}

/** Phone, SMS code, passcode. */
function Steps({ now }: { now: 1 | 2 | 3 }) {
  return (
    <div className="flex items-center justify-center gap-2" role="img" aria-label={`${now}-р алхам, нийт 3`}>
      {[1, 2, 3].map((n) => (
        <Fragment key={n}>
          {n > 1 ? <span className={cn("h-px w-6", n <= now ? "bg-foreground" : "bg-foreground/15")} /> : null}
          <span
            className={cn(
              "flex size-6.5 items-center justify-center rounded-full text-xs font-semibold",
              n === now ? "bg-foreground text-background" : n < now ? "ring-1 ring-foreground" : "text-muted-foreground ring-1 ring-foreground/20",
            )}
          >
            {n < now ? <Check className="size-3.5" /> : n}
          </span>
        </Fragment>
      ))}
    </div>
  );
}

function Labelled({ label, htmlFor, error, aside, children }: { label: string; htmlFor: string; error?: string; aside?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-end justify-between">
        <label htmlFor={htmlFor} className="text-sm font-medium text-muted-foreground">
          {label}
        </label>
        {aside}
      </div>
      {children}
      <FieldError>{error}</FieldError>
    </div>
  );
}

function Status({ error, children }: { error?: string; children?: React.ReactNode }) {
  return (
    <p role="status" className={cn("-my-2 text-center text-sm empty:hidden", error ? "text-danger" : "text-muted-foreground")}>
      {error ?? children}
    </p>
  );
}

function Submit({ busy, children }: { busy: boolean; children: React.ReactNode }) {
  return (
    <Button size="lg" type="submit" loading={busy} className="rounded-md">
      {children}
    </Button>
  );
}

function Switch({ ask, href, children }: { ask: string; href: string; children: React.ReactNode }) {
  return (
    <p className="-my-2 text-center text-sm text-muted-foreground">
      {ask}{" "}
      <Link href={href} className="inline-flex min-h-11 items-center px-1 font-semibold text-foreground underline underline-offset-4">
        {children}
      </Link>
    </p>
  );
}
