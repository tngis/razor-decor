"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { QPayPanel } from "./qpay-panel";

export function CncPay({ id, token }: { id: string; token: string }) {
  const [open, setOpen] = useState(false);
  const q = token ? `?t=${encodeURIComponent(token)}` : "";
  if (!open) return <Button size="lg" onClick={() => setOpen(true)}>Зөвшөөрч төлөх</Button>;
  return (
    <div className="w-full max-w-md">
      <QPayPanel
        createUrl={`/api/cnc/${id}/payment${q}`}
        statusUrl={`/api/cnc/${id}/payment${q}`}
        successUrl={`/account/cnc/${id}${q}`}
        retryHref={`/account/cnc/${id}${q}`}
        isPaid={(b) => (b.status === "quoted" ? false : b.status === "quote_expired" ? "dead" : true)}
      />
    </div>
  );
}
