-- Razor Decor: operating costs (Санхүүгийн зардал), unit costs (Өртөг) and profit reports.
--
-- * cost_categories: seeded list for a metal-fabrication shop. Staff read, super_admin write.
-- * costs: one row per expense, dated by the Ulaanbaatar calendar day it belongs to (`date`).
--   Staff read + write: operators record day-to-day expenses (material, courier, ...).
-- * product_variant_costs: unit cost per variant for COGS / gross margin. Kept in its own
--   staff-only table instead of a product_variants.cost_price column, because product_variants
--   is publicly readable (anon select) and a column there would leak purchase costs.
-- * finance-receipts: private storage bucket for receipt photos / PDFs, staff only.
--   The app serves them through short-lived signed URLs.
-- * admin_profit_summary / admin_profit_by_month: staff-checked SECURITY DEFINER aggregates.
--   Call them with the visitor's session client (is_staff() reads auth.uid()).
--   Same "sold" definition as admin_finance_summary: status paid/processing/shipped/delivered,
--   dated by paid_at. COGS uses the variant's *current* unit cost (no historical snapshot).

-- ---------------------------------------------------------------------------
-- Cost categories
-- ---------------------------------------------------------------------------
create table if not exists public.cost_categories (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[a-z][a-z0-9_]{1,39}$'),
  name text not null check (char_length(name) between 1 and 80),
  sort integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

insert into public.cost_categories (code, name, sort) values
  ('material', 'Материал, төмөр хуудас', 10),
  ('labor', 'Ажлын хөлс (гэрээт)', 20),
  ('salary', 'Цалин', 30),
  ('electricity', 'Цахилгаан', 40),
  ('rent', 'Түрээс', 50),
  ('delivery', 'Хүргэлт, шуудан', 60),
  ('marketing', 'Маркетинг, зар сурталчилгаа', 70),
  ('packaging', 'Савлагаа', 80),
  ('equipment', 'Тоног төхөөрөмж, засвар', 90),
  ('other', 'Бусад', 100)
on conflict (code) do nothing;

alter table public.cost_categories enable row level security;
drop policy if exists "cost_categories: staff read" on public.cost_categories;
create policy "cost_categories: staff read" on public.cost_categories
  for select using (public.is_staff());
drop policy if exists "cost_categories: super_admin write" on public.cost_categories;
create policy "cost_categories: super_admin write" on public.cost_categories
  for all using (public.is_super_admin()) with check (public.is_super_admin());

-- ---------------------------------------------------------------------------
-- Costs
-- ---------------------------------------------------------------------------
create table if not exists public.costs (
  id uuid primary key default gen_random_uuid(),
  date date not null,
  category_id uuid not null references public.cost_categories (id) on delete restrict,
  amount integer not null check (amount > 0),
  description text check (description is null or char_length(description) <= 500),
  vendor text check (vendor is null or char_length(vendor) <= 120),
  payment_method text not null default 'transfer'
    check (payment_method in ('cash', 'transfer', 'card', 'qpay', 'other')),
  receipt_path text check (receipt_path is null or receipt_path ~ '^receipts/[0-9]{4}/[0-9a-f-]{36}\.(jpg|jpeg|png|webp|pdf)$'),
  is_recurring boolean not null default false,
  created_by uuid references auth.users (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists costs_date_idx on public.costs (date desc);
create index if not exists costs_category_idx on public.costs (category_id, date);

drop trigger if exists costs_updated_at on public.costs;
create trigger costs_updated_at before update on public.costs
  for each row execute function public.set_updated_at();

alter table public.costs enable row level security;
drop policy if exists "costs: staff all" on public.costs;
create policy "costs: staff all" on public.costs
  for all using (public.is_staff()) with check (public.is_staff());

-- ---------------------------------------------------------------------------
-- Unit cost per variant (expand-only; products editor is untouched)
-- ---------------------------------------------------------------------------
create table if not exists public.product_variant_costs (
  variant_id uuid primary key references public.product_variants (id) on delete cascade,
  cost_price integer not null check (cost_price >= 0),
  updated_by uuid references auth.users (id) on delete set null default auth.uid(),
  updated_at timestamptz not null default now()
);

drop trigger if exists product_variant_costs_updated_at on public.product_variant_costs;
create trigger product_variant_costs_updated_at before update on public.product_variant_costs
  for each row execute function public.set_updated_at();

alter table public.product_variant_costs enable row level security;
drop policy if exists "product_variant_costs: staff all" on public.product_variant_costs;
create policy "product_variant_costs: staff all" on public.product_variant_costs
  for all using (public.is_staff()) with check (public.is_staff());

-- ---------------------------------------------------------------------------
-- Receipts bucket (private)
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('finance-receipts', 'finance-receipts', false, 10485760,
        array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do nothing;

drop policy if exists "finance-receipts: staff read" on storage.objects;
create policy "finance-receipts: staff read" on storage.objects
  for select using (bucket_id = 'finance-receipts' and public.is_staff());
drop policy if exists "finance-receipts: staff insert" on storage.objects;
create policy "finance-receipts: staff insert" on storage.objects
  for insert with check (bucket_id = 'finance-receipts' and public.is_staff());
drop policy if exists "finance-receipts: staff delete" on storage.objects;
create policy "finance-receipts: staff delete" on storage.objects
  for delete using (bucket_id = 'finance-receipts' and public.is_staff());

-- ---------------------------------------------------------------------------
-- Profit for a range: [p_from, p_to), costs by Ulaanbaatar calendar day
-- ---------------------------------------------------------------------------
create or replace function public.admin_profit_summary(p_from timestamptz, p_to timestamptz)
returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_from_day date := (p_from at time zone 'Asia/Ulaanbaatar')::date;
  v_to_day date := (p_to at time zone 'Asia/Ulaanbaatar')::date;  -- exclusive
  v_net bigint;
  v_cnc bigint;
  v_qty bigint;
  v_qty_costed bigint;
  v_cogs bigint;
  v_costed_revenue bigint;
  v_costs bigint;
  v_by_cat jsonb;
begin
  if not public.is_staff() then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;

  select coalesce(sum(o.total), 0) into v_net
    from public.orders o
   where o.status in ('paid', 'processing', 'shipped', 'delivered')
     and o.paid_at >= p_from and o.paid_at < p_to;

  select coalesce(sum(p.amount), 0) into v_cnc
    from public.payments p
   where p.cnc_request_id is not null and p.status = 'paid'
     and p.paid_at >= p_from and p.paid_at < p_to;

  select coalesce(sum(i.quantity), 0),
         coalesce(sum(i.quantity) filter (where vc.cost_price is not null), 0),
         coalesce(sum(i.quantity::bigint * vc.cost_price), 0),
         coalesce(sum(i.line_total) filter (where vc.cost_price is not null), 0)
    into v_qty, v_qty_costed, v_cogs, v_costed_revenue
    from public.order_items i
    join public.orders o on o.id = i.order_id
    left join public.product_variant_costs vc on vc.variant_id = i.variant_id
   where o.status in ('paid', 'processing', 'shipped', 'delivered')
     and o.paid_at >= p_from and o.paid_at < p_to;

  select coalesce(sum(c.amount), 0) into v_costs
    from public.costs c
   where c.date >= v_from_day and c.date < v_to_day;

  select coalesce(jsonb_agg(jsonb_build_object(
           'category_id', x.id, 'code', x.code, 'name', x.name, 'amount', x.amount, 'count', x.cnt
         ) order by x.amount desc), '[]'::jsonb)
    into v_by_cat
    from (
      select cc.id, cc.code, cc.name, sum(c.amount)::bigint as amount, count(*)::integer as cnt
        from public.costs c
        join public.cost_categories cc on cc.id = c.category_id
       where c.date >= v_from_day and c.date < v_to_day
       group by cc.id
    ) x;

  return jsonb_build_object(
    'net_sales', v_net,
    'cnc_revenue', v_cnc,
    'revenue', v_net + v_cnc,
    'items_qty', v_qty,
    'items_qty_costed', v_qty_costed,
    'cogs', v_cogs,
    'costed_revenue', v_costed_revenue,
    'operating_costs', v_costs,
    'gross_profit', v_net + v_cnc - v_cogs,
    'profit', v_net + v_cnc - v_cogs - v_costs,
    'costs_by_category', v_by_cat
  );
end $$;

-- ---------------------------------------------------------------------------
-- Profit by Ulaanbaatar calendar month, last p_months months including the current one
-- ---------------------------------------------------------------------------
create or replace function public.admin_profit_by_month(p_months integer default 12)
returns table (
  month date, net_sales bigint, cnc_revenue bigint, cogs bigint,
  items_qty bigint, items_qty_costed bigint, operating_costs bigint, profit bigint
)
language plpgsql stable security definer set search_path = public as $$
declare
  v_n integer := greatest(1, least(coalesce(p_months, 12), 36));
  v_this date := date_trunc('month', (now() at time zone 'Asia/Ulaanbaatar'))::date;
  v_first date;
begin
  if not public.is_staff() then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  v_first := (v_this - make_interval(months => v_n - 1))::date;

  return query
  with months as (
    select m::date as month
      from generate_series(v_first::timestamp, v_this::timestamp, interval '1 month') m
  ),
  o as (
    select date_trunc('month', o.paid_at at time zone 'Asia/Ulaanbaatar')::date as month,
           sum(o.total)::bigint as total
      from public.orders o
     where o.status in ('paid', 'processing', 'shipped', 'delivered')
       and o.paid_at >= (v_first::timestamp at time zone 'Asia/Ulaanbaatar')
     group by 1
  ),
  it as (
    select date_trunc('month', o.paid_at at time zone 'Asia/Ulaanbaatar')::date as month,
           sum(i.quantity)::bigint as qty,
           coalesce(sum(i.quantity) filter (where vc.cost_price is not null), 0)::bigint as qty_costed,
           coalesce(sum(i.quantity::bigint * vc.cost_price), 0)::bigint as cogs
      from public.order_items i
      join public.orders o on o.id = i.order_id
      left join public.product_variant_costs vc on vc.variant_id = i.variant_id
     where o.status in ('paid', 'processing', 'shipped', 'delivered')
       and o.paid_at >= (v_first::timestamp at time zone 'Asia/Ulaanbaatar')
     group by 1
  ),
  cnc as (
    select date_trunc('month', p.paid_at at time zone 'Asia/Ulaanbaatar')::date as month,
           sum(p.amount)::bigint as amount
      from public.payments p
     where p.cnc_request_id is not null and p.status = 'paid'
       and p.paid_at >= (v_first::timestamp at time zone 'Asia/Ulaanbaatar')
     group by 1
  ),
  c as (
    select date_trunc('month', c.date::timestamp)::date as month, sum(c.amount)::bigint as amount
      from public.costs c
     where c.date >= v_first
     group by 1
  )
  select months.month,
         coalesce(o.total, 0)::bigint,
         coalesce(cnc.amount, 0)::bigint,
         coalesce(it.cogs, 0)::bigint,
         coalesce(it.qty, 0)::bigint,
         coalesce(it.qty_costed, 0)::bigint,
         coalesce(c.amount, 0)::bigint,
         (coalesce(o.total, 0) + coalesce(cnc.amount, 0) - coalesce(it.cogs, 0) - coalesce(c.amount, 0))::bigint
    from months
    left join o on o.month = months.month
    left join it on it.month = months.month
    left join cnc on cnc.month = months.month
    left join c on c.month = months.month
   order by months.month desc;
end $$;

revoke execute on function public.admin_profit_summary(timestamptz, timestamptz) from public, anon;
revoke execute on function public.admin_profit_by_month(integer) from public, anon;
grant execute on function public.admin_profit_summary(timestamptz, timestamptz) to authenticated, service_role;
grant execute on function public.admin_profit_by_month(integer) to authenticated, service_role;
