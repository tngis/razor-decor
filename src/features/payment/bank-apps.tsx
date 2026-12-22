"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

export type BankApp = { name: string; description: string; logo: string; link: string };

const LAST_BANK_KEY = "rd-last-bank";
/** An installed app takes over well within this. */
const HANDOFF_MS = 1500;

function readLastBank() {
  try {
    return localStorage.getItem(LAST_BANK_KEY);
  } catch {
    return null;
  }
}

/**
 * Bank app links (Vonscent). The app used last comes first. A link to an app
 * that is not installed fails silently, so if the page is still on screen a
 * moment after the tap, say why instead of leaving a dead icon.
 *
 * Rendered only once the invoice has arrived, so never on the server: reading
 * localStorage during the first render is safe.
 */
export function BankApps({ apps }: { apps: BankApp[] }) {
  const [last] = useState(readLastBank);
  const [tapped, setTapped] = useState<{ name: string; at: number } | null>(null);
  const [stuck, setStuck] = useState<string | null>(null);

  useEffect(() => {
    if (!tapped) return;
    const t = setTimeout(() => {
      if (document.visibilityState === "visible") setStuck(tapped.name);
    }, HANDOFF_MS);
    // Leaving for the app hides the page: it worked.
    const left = () => clearTimeout(t);
    document.addEventListener("visibilitychange", left, { once: true });
    return () => {
      clearTimeout(t);
      document.removeEventListener("visibilitychange", left);
    };
  }, [tapped]);

  const sorted = [...apps].sort((a, b) => Number(b.name === last) - Number(a.name === last));

  return (
    <div className="flex flex-col gap-3">
      <h2 className="font-semibold">Банкны апп сонгох</h2>
      <ul className="grid grid-cols-3 gap-3">
        {sorted.map((b) => (
          <li key={b.name}>
            <a
              href={b.link}
              onClick={() => {
                try {
                  localStorage.setItem(LAST_BANK_KEY, b.name);
                } catch {
                  // Storage blocked: the link itself still works.
                }
                setStuck(null);
                setTapped({ name: b.description || b.name, at: Date.now() });
              }}
              className={cn(
                "relative flex h-full flex-col items-center gap-2 rounded border p-3 text-center text-xs font-medium transition-transform active:scale-95",
                b.name === last && "border-foreground",
              )}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={b.logo} alt="" className="size-11 rounded-lg bg-muted" />
              {b.description || b.name}
              {b.name === last ? <span className="text-[11px] font-normal text-muted-foreground">Сүүлд ашигласан</span> : null}
            </a>
          </li>
        ))}
      </ul>
      {stuck ? (
        <p role="status" className="rounded bg-muted px-3 py-2 text-sm text-muted-foreground">
          <strong className="text-foreground">{stuck}</strong> апп нээгдсэнгүй. Суулгаагүй байж магадгүй. Өөр апп сонгох, эсвэл доорх QR кодыг өөр төхөөрөмжөөс уншуулна уу.
        </p>
      ) : null}
    </div>
  );
}
