"use client";

import { Loader2, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { useCart } from "@/features/cart/store";
import { formatMNT } from "@/lib/format";

type Invoice = {
  paymentId: string;
  amount: number;
  qrImage: string | null;
  deeplinks: { name: string; description: string; logo: string; link: string }[];
  expiresAt: string | null;
};

type State = "loading" | "waiting" | "expired" | "error" | "paid";

/**
 * QPay payment screen: QR on desktop, bank app deeplinks on mobile.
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
  const stopped = useRef(false);

  const create = useCallback(async () => {
    setState("loading");
    setError(null);
    const res = await fetch(createUrl, { method: "POST" });
    const body = await res.json();
    if (!res.ok) {
      setError(body.error ?? "Алдаа гарлаа");
      setState("error");
      return;
    }
    setInvoice(body);
    setState("waiting");
  }, [createUrl]);

  const check = useCallback(async () => {
    const res = await fetch(statusUrl, { cache: "no-store" });
    if (!res.ok) return;
    const body = await res.json();
    const r = isPaid(body);
    if (r === true) {
      stopped.current = true;
      setState("paid");
      clearCart();
      router.replace(successUrl);
    } else if (r === "dead") {
      stopped.current = true;
      setState("expired");
    }
  }, [statusUrl, isPaid, clearCart, router, successUrl]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- kick off invoice creation on mount
    create();
  }, [create]);

  useEffect(() => {
    if (state !== "waiting") return;
    const t = setInterval(() => {
      if (stopped.current || document.hidden) return;
      if (invoice?.expiresAt && new Date(invoice.expiresAt) < new Date()) {
        setState("expired");
        return;
      }
      check();
    }, 4000);
    return () => clearInterval(t);
  }, [state, invoice, check]);

  if (state === "loading" || state === "paid") {
    return (
      <div className="flex flex-col items-center gap-3 py-16 text-muted-foreground" role="status">
        <Loader2 className="size-8 animate-spin" aria-hidden />
        {state === "paid" ? "Төлбөр амжилттай. Шилжиж байна…" : "QPay нэхэмжлэх үүсгэж байна…"}
      </div>
    );
  }

  if (state === "error" || state === "expired") {
    return (
      <div className="flex flex-col items-center gap-4 rounded bg-muted px-6 py-12 text-center">
        <h2 className="text-2xl font-semibold">{state === "expired" ? "Төлбөрийн хугацаа дууссан" : "Төлбөр үүсгэж чадсангүй"}</h2>
        <p className="max-w-md text-muted-foreground">{error ?? "Сагс тань хадгалагдсан байгаа. Дахин оролдоно уу."}</p>
        <div className="flex flex-wrap justify-center gap-3">
          <Button onClick={create}>Дахин оролдох</Button>
          <Button variant="outline" asChild>
            <Link href={retryHref}>Сагс руу буцах</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-baseline justify-between">
        <span className="text-muted-foreground">Төлөх дүн</span>
        <span className="font-display text-3xl font-bold">{invoice ? formatMNT(invoice.amount) : ""}</span>
      </div>

      {invoice?.qrImage ? (
        <div className="hidden flex-col items-center gap-3 rounded border p-6 md:flex">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`data:image/png;base64,${invoice.qrImage}`} alt="QPay QR код" className="size-64" />
          <p className="text-sm text-muted-foreground">Банкны апп-аараа QR кодыг уншуулна уу</p>
        </div>
      ) : null}

      {invoice?.deeplinks.length ? (
        <div className="flex flex-col gap-3 md:hidden">
          <h2 className="font-semibold">Банкны апп сонгох</h2>
          <ul className="grid grid-cols-3 gap-3">
            {invoice.deeplinks.map((b) => (
              <li key={b.name}>
                <a href={b.link} className="flex flex-col items-center gap-2 rounded border p-3 text-center text-xs font-medium">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={b.logo} alt="" className="size-11 rounded-lg" />
                  {b.description}
                </a>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="flex items-center gap-3 rounded bg-muted p-4 text-sm" role="status" aria-live="polite">
        <Loader2 className="size-4 animate-spin" aria-hidden />
        Төлбөр хүлээж байна. Төлсний дараа автоматаар шилжинэ.
      </div>
      <Button
        variant="outline"
        size="lg"
        disabled={checking}
        onClick={async () => {
          setChecking(true);
          await check();
          setChecking(false);
        }}
      >
        <RefreshCw className={checking ? "animate-spin" : ""} /> Төлбөр шалгах
      </Button>
    </div>
  );
}
