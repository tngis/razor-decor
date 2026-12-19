"use client";

import { QPayPanel } from "./qpay-panel";

export function OrderPay({ orderId, token, retryHref }: { orderId: string; token: string; retryHref: string }) {
  const q = token ? `?t=${encodeURIComponent(token)}` : "";
  return (
    <QPayPanel
      createUrl={`/api/orders/${orderId}/payment${q}`}
      statusUrl={`/api/orders/${orderId}/payment${q}`}
      successUrl={`/order/${orderId}/success${q}`}
      retryHref={retryHref}
      isPaid={(b) => (b.orderStatus === "pending_payment" || b.orderStatus === undefined ? false : b.orderStatus === "cancelled" ? "dead" : true)}
    />
  );
}
