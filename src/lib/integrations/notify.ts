import "server-only";
import { serverEnv } from "@/lib/env";
import { formatMNT } from "@/lib/format";

/** Telegram message to the admin chat. Never throws: notifications must not break checkout. */
export async function notifyAdmins(text: string) {
  try {
    const env = serverEnv();
    if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_ADMIN_CHAT_ID) return;
    await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ chat_id: env.TELEGRAM_ADMIN_CHAT_ID, text, disable_web_page_preview: true }),
    });
  } catch (e) {
    console.error("telegram notify failed", e);
  }
}

/** Transactional email through Resend's HTTP API. Never throws. */
export async function sendEmail(to: string, subject: string, html: string) {
  try {
    const env = serverEnv();
    if (!env.RESEND_API_KEY || !env.EMAIL_FROM) return;
    await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${env.RESEND_API_KEY}` },
      body: JSON.stringify({ from: env.EMAIL_FROM, to, subject, html }),
    });
  } catch (e) {
    console.error("email failed", e);
  }
}

export function orderPaidMessage(o: { number: string; total: number; customer_name: string; phone: string }) {
  return `🧾 Шинэ захиалга төлөгдлөө\n${o.number} · ${formatMNT(o.total)}\n${o.customer_name} · ${o.phone}`;
}
