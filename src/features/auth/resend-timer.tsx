"use client";

import { useEffect, useState } from "react";

export function ResendButton({ onResend, seconds = 60, startedAt }: { onResend: () => void; seconds?: number; startedAt: number }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const left = Math.max(0, seconds - Math.floor((now - startedAt) / 1000));
  return (
    <button type="button" onClick={onResend} disabled={left > 0} className="min-h-11 text-sm font-semibold underline underline-offset-4 disabled:font-normal disabled:text-muted-foreground disabled:no-underline">
      {left > 0 ? `Дахин илгээх (${left}с)` : "Код дахин илгээх"}
    </button>
  );
}
