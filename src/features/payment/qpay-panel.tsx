"use client";

import { Loader2, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { useCart } from "@/features/cart/store";
import { clearCheckoutDraft } from "@/features/checkout/draft";
import { formatMNT } from "@/lib/format";
import { BankApps, type BankApp } from "./bank-apps";

type Invoice = {
  paymentId: string;
  amount: number;
  qrImage: string | null;
  deeplinks: BankApp[];
  expiresAt: string | null;
};

/** `closed`: the order itself is gone, so another invoice cannot help. */
type State = "loading" | "waiting" | "expired" | "closed" | "error" | "paid";

const POLL_MS = 4000;
const NETWORK_ERROR = "Сүлжээнд холбогдож чадсангүй. Интернэтээ шалгаад дахин оролдоно уу.";

/** «29:41» */
function formatLeft(ms: number) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/**
 * QPay payment screen: QR on desktop, bank app deeplinks on a phone or tablet.
 * Polls the server, which confirms with QPay; the callback/cron cover closed tabs.
 */
export function QPayPanel({
  createUrl,
  statusUrl,
  successUrl,
  retryHref,
  isPaid,
}: {
  createUrl: string;
  statusUrl: string;
  successUrl: string;
  retryHref: string;
  isPaid: (body: Record<string, unknown>) => boolean | "dead";
}) {
  const router = useRouter();
  const clearCart = useCart((s) => s.clearOrdered);
  const [state, setState] = useState<State>("loading");
  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  /** Time left to pay, by the server's clock. */
  const [left, setLeft] = useState<number | null>(null);
  const deadline = useRef<number | null>(null);
  const stopped = useRef(false);
  /** The parent passes a new function each render; the poll below must not restart for it. */
  const paidRef = useRef(isPaid);
  useEffect(() => {
    paidRef.current = isPaid;
  });

  const create = useCallback(async () => {
    setState("loading");
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(createUrl, { method: "POST" });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(body.error ?? "Алдаа гарлаа. Дахин оролдоно уу.");
        setState("error");
        return;
      }
      // A phone whose clock is off would otherwise see a fresh invoice as expired.
      const serverNow = Date.parse(res.headers.get("date") ?? "") || Date.now();
      deadline.current = body.expiresAt ? Date.now() + (Date.parse(body.expiresAt) - serverNow) : null;
      setLeft(deadline.current ? deadline.current - Date.now() : null);
      setInvoice(body);
      setState("waiting");
    } catch {
      setError(NETWORK_ERROR);
      setState("error");
    }
  }, [createUrl]);

  /** True once there is nothing left to wait for. Throws when the network or server fails. */
  const check = useCallback(async () => {
    const res = await fetch(statusUrl, { cache: "no-store" });
    if (!res.ok) throw new Error("STATUS_FAILED");
    const r = paidRef.current(await res.json());
    // An earlier, slower request may already have settled it.
    if (stopped.current) return true;
    if (r === true) {
      stopped.current = true;
      setState("paid");
      clearCart();
      clearCheckoutDraft();
      router.replace(successUrl);
      return true;
    }
    if (r === "dead") {
      stopped.current = true;
      setState("closed");
      return true;
    }
    return false;
  }, [statusUrl, clearCart, router, successUrl]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- kick off invoice creation on mount
    create();
  }, [create]);

  useEffect(() => {
    if (state !== "waiting") return;
    let busy = false;
    const poll = async () => {
      if (busy || stopped.current || document.hidden) return;
      busy = true;
      try {
        const over = deadline.current != null && Date.now() >= deadline.current;
        // Ask once more before giving up: it may have been paid in the last seconds.
        const done = await check();
        if (!done && over) setState("expired");
      } catch {
        // A dropped request: the next tick tries again.
      } finally {
        busy = false;
      }
    };
    const t = setInterval(poll, POLL_MS);
    const clock = setInterval(() => {
      if (deadline.current != null) setLeft(deadline.current - Date.now());
    }, 1000);
    // Back from the bank app, most likely paid: do not wait for the next tick.
    document.addEventListener("visibilitychange", poll);
    return () => {
      clearInterval(t);
      clearInterval(clock);
      document.removeEventListener("visibilitychange", poll);
    };
  }, [state, check]);

  async function checkNow() {
    setChecking(true);
    setNotice(null);
    try {
      if (!(await check())) setNotice("Төлбөр хараахан бүртгэгдээгүй байна. Төлсөн бол хэдэн секундийн дараа дахин шалгана уу.");
    } catch {
      setNotice(NETWORK_ERROR);
    } finally {
      setChecking(false);
    }
  }

  if (state === "loading" || state === "paid") {
    return (
      <div className="flex flex-col items-center gap-3 py-16 text-muted-foreground" role="status">
        <Loader2 className="size-8 animate-spin" aria-hidden />
        {state === "paid" ? "Төлбөр амжилттай. Шилжиж байна…" : "QPay нэхэмжлэх үүсгэж байна…"}
      </div>
    );
  }

  if (state === "error" || state === "expired" || state === "closed") {
    return (
      <div className="flex flex-col items-center gap-4 rounded bg-muted px-6 py-12 text-center">
        <h2 className="text-2xl font-semibold">{state === "error" ? "Төлбөр үүсгэж чадсангүй" : "Төлбөрийн хугацаа дууссан"}</h2>
        <p className="max-w-md text-muted-foreground">
          {error ?? (state === "expired" ? "Дахин оролдвол шинэ нэхэмжлэх үүснэ." : "Сагс тань хадгалагдсан байгаа. Дахин захиална уу.")}
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          {state === "closed" ? null : <Button onClick={create}>Дахин оролдох</Button>}
          <Button variant={state === "closed" ? "primary" : "outline"} asChild>
            <Link href={retryHref}>Буцах</Link>
          </Button>
        </div>
      </div>
    );
  }

  const qr = invoice?.qrImage ? (
    <div className="flex flex-col items-center gap-3 rounded border p-6">
      {/* White margin on purpose: scanners need it, and the dark theme has none. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`data:image/png;base64,${invoice.qrImage}`} alt="QPay QR код" className="size-64 rounded bg-white p-2" />
      <p className="text-center text-sm text-muted-foreground">Банкны апп-аараа QR кодыг уншуулна уу</p>
    </div>
  ) : null;
  const apps = invoice?.deeplinks.length ? invoice.deeplinks : null;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-baseline justify-between">
        <span className="text-muted-foreground">Төлөх дүн</span>
        <span className="font-display text-3xl font-bold">{invoice ? formatMNT(invoice.amount) : ""}</span>
      </div>

      {/* By pointer, not width: a narrow laptop window still cannot open a bank app. */}
      {apps ? (
        <>
          <div className="pointer-fine:hidden">
            <BankApps apps={apps} />
          </div>
          {qr ? (
            <details className="pointer-fine:hidden">
              <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold underline underline-offset-4">QR кодоор төлөх</summary>
              <div className="pt-3">{qr}</div>
            </details>
          ) : null}
          <div className="hidden pointer-fine:block">{qr}</div>
        </>
      ) : (
        qr
      )}

      <div className="flex items-center gap-3 rounded bg-muted p-4 text-sm">
        <Loader2 className="size-4 shrink-0 animate-spin" aria-hidden />
        <span className="flex-1">Төлбөр хүлээж байна. Төлсний дараа автоматаар шилжинэ.</span>
        {left != null ? (
          <span className="font-semibold tabular-nums" aria-label="Төлөх хугацаа">
            {formatLeft(left)}
          </span>
        ) : null}
      </div>
      <Button variant="outline" size="lg" disabled={checking} onClick={checkNow}>
        <RefreshCw className={checking ? "animate-spin" : ""} /> Төлбөр шалгах
      </Button>
      {/* Always in the page, so screen readers announce what lands in it. */}
      <p role="status" className="-mt-3 text-center text-sm text-muted-foreground empty:hidden">
        {notice}
      </p>
    </div>
  );
}
