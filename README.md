# Razor Decor web

Mongolian-language B2C store for Razor Decor's own metal products, plus CNC cutting quotes and a number-plate customizer.

**Stack:** Next.js 16.2 (App Router, ISR) · React 19.2 · TypeScript strict · Tailwind CSS 4 · Supabase (Postgres, Auth, Storage, pg_cron) · Zustand · TanStack Query/Table · react-hook-form + Zod · QPay · WeSend SMS · Resend · Telegram · Vitest · pnpm.

## Run it

```bash
pnpm install
cp .env.example .env.local   # leave Supabase empty to browse on demo data
pnpm dev
```

Without Supabase env the storefront (home, listing, search, product pages, plate preview, cart) runs on the demo catalog in `src/features/catalog/demo-data.ts`. Checkout, login, CNC submit and admin need Supabase.

## Supabase setup

1. Create dev and prod projects. Apply `supabase/migrations/*` (`supabase db push`) and, for dev, `supabase/seed.sql`.
2. **Auth → Phone**: enable phone sign-in. **Auth → Hooks → Send SMS**: point to `https://<site>/api/auth/sms-hook` and copy the secret into `SUPABASE_AUTH_SMS_HOOK_SECRET`. Supabase generates the OTP, we deliver it through WeSend.
3. **Database → Extensions**: pg_cron (the cron migration schedules reservation release, quote expiry and OTP cleanup).
4. Make yourself admin: `update profiles set role = 'super_admin' where phone = '99xxxxxx';`
5. Regenerate types later with `supabase gen types typescript` if you want a typed client.

## How the money paths work

- `create_order(jsonb)` (Postgres RPC, service role only) locks the variant rows, recomputes every price, fee and point discount from the DB, and **reserves** stock for 30 min.
- `/order/[id]/pay` creates a QPay invoice. Payment is confirmed only via QPay `/v2/payment/check` — from page polling, the QPay callback, or the `/api/cron/reconcile-payments` Vercel cron. `mark_order_paid` is idempotent: it commits stock, awards 1% points and sends SMS + Telegram.
- Unpaid orders are cancelled by pg_cron (`release_expired_reservations`), which releases stock and refunds redeemed points. The client cart is kept until payment succeeds.
- Guests verify their phone by OTP (`/api/otp/*`, signed short-lived token). Their order pages use an HMAC access token in the URL. When they later sign up with the same phone, `handle_new_user` links their past orders and CNC requests.

## Layout

```
src/app/(shop)/…        storefront, account, checkout, CNC
src/app/(admin)/admin/… admin (operator / super_admin)
src/app/api/…           route handlers (OTP, orders, QPay, CNC, uploads, cron, SMS hook)
src/features/…          catalog, cart, checkout, payment, orders, plate, cnc, auth, admin
src/lib/…               env, supabase clients, auth, otp tokens, integrations (qpay, wesend, notify)
supabase/               migrations, seed, DB smoke tests
```

## Checks

```bash
pnpm typecheck && pnpm lint && pnpm test && pnpm build
pnpm db:test     # needs a local Postgres; applies migrations and runs the order RPC smoke test
```

## Not done yet

- WeSend endpoint/payload in `src/lib/integrations/wesend.ts` is a placeholder until their API docs are confirmed.
- Admin: product editor (Tiptap, image upload, variants), and the sections marked as placeholders in `features/admin/nav.ts` (tags, inventory, customers, promotions, loyalty, hero, broadcasts, finance, reports, settings).
- Sentry, Crisp, OpenAI image generation, 3D hero, Playwright e2e, Excel reports.
- Real copy for help/terms/privacy/contact and delivery fees (placeholders in `[...]`).
