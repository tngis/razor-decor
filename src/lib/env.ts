import { z } from "zod";

/**
 * Public env is inlined at build time, so each key must be referenced literally.
 * Supabase is optional in development: without it the storefront runs on demo data.
 */
const publicEnv = {
  NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "",
  NEXT_PUBLIC_SENTRY_DSN: process.env.NEXT_PUBLIC_SENTRY_DSN ?? "",
  NEXT_PUBLIC_CRISP_WEBSITE_ID: process.env.NEXT_PUBLIC_CRISP_WEBSITE_ID ?? "",
};

export const env = publicEnv;

export const isSupabaseConfigured = Boolean(
  publicEnv.NEXT_PUBLIC_SUPABASE_URL && publicEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY,
);

const serverSchema = z.object({
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
  SUPABASE_AUTH_SMS_HOOK_SECRET: z.string().optional(),
  OTP_TOKEN_SECRET: z.string().min(32),
  QPAY_BASE_URL: z.string().url().default("https://merchant.qpay.mn"),
  QPAY_CLIENT_ID: z.string().optional(),
  QPAY_CLIENT_SECRET: z.string().optional(),
  QPAY_INVOICE_CODE: z.string().optional(),
  // QPay credentials are checked when a payment is made (see lib/integrations/qpay.ts),
  // so SMS/login keep working before the merchant account is set up.
  QPAY_CALLBACK_SECRET: z.string().min(16),
  RESEND_API_KEY: z.string().optional(),
  EMAIL_FROM: z.string().optional(),
  STORE_INBOX_EMAIL: z.string().optional(),
  WESEND_API_URL: z.string().url().optional(),
  WESEND_API_KEY: z.string().optional(),
  WESEND_TEST_API_KEY: z.string().optional(),
  WESEND_SENDER: z.string().optional(),
  TELEGRAM_BOT_TOKEN: z.string().optional(),
  TELEGRAM_ADMIN_CHAT_ID: z.string().optional(),
  CRON_SECRET: z.string().optional(),
  OPENAI_API_KEY: z.string().optional(),
  OPENAI_IMAGE_MODEL: z.string().optional(),
});

export type ServerEnv = z.infer<typeof serverSchema>;

let cached: ServerEnv | null = null;

/** Validated server-only env. Throws a readable error listing missing keys. */
export function serverEnv(): ServerEnv {
  if (cached) return cached;
  const parsed = serverSchema.safeParse(process.env);
  if (!parsed.success) {
    const keys = parsed.error.issues.map((i) => i.path.join(".")).join(", ");
    throw new Error(`Missing or invalid server env: ${keys}`);
  }
  cached = parsed.data;
  return cached;
}
