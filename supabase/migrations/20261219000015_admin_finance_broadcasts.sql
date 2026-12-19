-- Razor Decor: admin finance / reports aggregates and SMS broadcasts.
--
-- * Report RPCs aggregate in SQL so the admin never pulls every order row into JS.
--   They are SECURITY DEFINER but refuse anyone who is not staff (is_staff() reads auth.uid(),
--   so call them with the visitor's session client, not the service role).
--   Day boundaries are Asia/Ulaanbaatar. Ranges are half-open: [p_from, p_to).
-- * "Sold" orders = status paid/processing/shipped/delivered, dated by paid_at.
-- * broadcasts: SMS campaign history (staff read, super_admin write).
-- * profiles.marketing_opt_out: customers who opted out are never included in a broadcast.

-- ---------------------------------------------------------------------------
-- Indexes for range queries
-- ---------------------------------------------------------------------------
create index if not exists orders_paid_at_idx on public.orders (paid_at) where paid_at is not null;
create index if not exists orders_created_at_idx on public.orders (created_at);
create index if not exists payments_created_at_idx on public.payments (created_at);
create index if not exists payments_cnc_idx on public.payments (cnc_request_id) where cnc_request_id is not null;
create index if not exists cnc_requests_created_at_idx on public.cnc_requests (created_at);

-- ---------------------------------------------------------------------------
-- Finance KPIs
-- ---------------------------------------------------------------------------
create or replace function public.admin_finance_summary(p_from timestamptz, p_to timestamptz)
returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v jsonb;
begin
  if not public.is_staff() then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'order_count', s.cnt,
    'gross_sales', s.subtotal,
    'delivery_fees', s.delivery,
    'points_discounts', s.points,
    'net_sales', s.total,
    'aov', case when s.cnt > 0 then round(s.total::numeric / s.cnt) else 0 end,
    'cnc_paid_revenue', (
      select coalesce(sum(p.amount), 0) from public.payments p
       where p.cnc_request_id is not null and p.status = 'paid'
         and p.paid_at >= p_from and p.paid_at < p_to
    ),
    'cnc_paid_count', (
      select count(*) from public.payments p
       where p.cnc_request_id is not null and p.status = 'paid'
         and p.paid_at >= p_from and p.paid_at < p_to
    ),
    -- Paid, then cancelled by staff: money that has to be refunded.
    'cancelled_paid_amount', (
      select coalesce(sum(o.total), 0) from public.orders o
       where o.status = 'cancelled' and o.paid_at is not null
         and o.cancelled_at >= p_from and o.cancelled_at < p_to
    ),
    'cancelled_paid_count', (
      select count(*) from public.orders o
       where o.status = 'cancelled' and o.paid_at is not null
         and o.cancelled_at >= p_from and o.cancelled_at < p_to
    ),
    -- Never paid (payment window expired or cancelled before payment).
    'cancelled_unpaid_count', (
      select count(*) from public.orders o
       where o.status = 'cancelled' and o.paid_at is null
         and o.cancelled_at >= p_from and o.cancelled_at < p_to
    ),
    'returned_amount', (
      select coalesce(sum(o.total), 0) from public.orders o
       where o.status = 'returned' and exists (
         select 1 from public.order_events e
          where e.order_id = o.id and e.status = 'returned'
            and e.created_at >= p_from and e.created_at < p_to
       )
    ),
    'returned_count', (
      select count(*) from public.orders o
       where o.status = 'returned' and exists (
         select 1 from public.order_events e
          where e.order_id = o.id and e.status = 'returned'
            and e.created_at >= p_from and e.created_at < p_to
       )
    ),
    'pending_payment_amount', (
      select coalesce(sum(o.total), 0) from public.orders o
       where o.status = 'pending_payment' and o.created_at >= p_from and o.created_at < p_to
    ),
    'pending_payment_count', (
      select count(*) from public.orders o
       where o.status = 'pending_payment' and o.created_at >= p_from and o.created_at < p_to
    )
  ) into v
  from (
    select count(*)::integer as cnt,
           coalesce(sum(o.subtotal), 0)::bigint as subtotal,
           coalesce(sum(o.delivery_fee), 0)::bigint as delivery,
           coalesce(sum(o.points_used), 0)::bigint as points,
           coalesce(sum(o.total), 0)::bigint as total
      from public.orders o
     where o.status in ('paid', 'processing', 'shipped', 'delivered')
       and o.paid_at >= p_from and o.paid_at < p_to
  ) s;

  return v;
end $$;

-- ---------------------------------------------------------------------------
-- Sales by day (Ulaanbaatar calendar days, zero-filled)
-- ---------------------------------------------------------------------------
create or replace function public.admin_sales_by_day(p_from timestamptz, p_to timestamptz)
returns table (
  day date, order_count integer, items_qty integer, gross_sales bigint,
  delivery_fees bigint, points_discounts bigint, net_sales bigint, cnc_revenue bigint
)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_staff() then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  return query
  with days as (
    select d::date as day
      from generate_series(
        (p_from at time zone 'Asia/Ulaanbaatar')::date::timestamp,
        ((p_to - interval '1 microsecond') at time zone 'Asia/Ulaanbaatar')::date::timestamp,
        interval '1 day'
      ) d
  ),
  o as (
    select (o.paid_at at time zone 'Asia/Ulaanbaatar')::date as day,
           count(*)::integer as cnt,
           sum(o.subtotal)::bigint as subtotal,
           sum(o.delivery_fee)::bigint as delivery,
           sum(o.points_used)::bigint as points,
           sum(o.total)::bigint as total,
           coalesce(sum(it.qty), 0)::integer as qty
      from public.orders o
      left join lateral (
        select sum(i.quantity) as qty from public.order_items i where i.order_id = o.id
      ) it on true
     where o.status in ('paid', 'processing', 'shipped', 'delivered')
       and o.paid_at >= p_from and o.paid_at < p_to
     group by 1
  ),
  c as (
    select (p.paid_at at time zone 'Asia/Ulaanbaatar')::date as day, sum(p.amount)::bigint as amount
      from public.payments p
     where p.cnc_request_id is not null and p.status = 'paid'
       and p.paid_at >= p_from and p.paid_at < p_to
     group by 1
  )
  select days.day,
         coalesce(o.cnt, 0), coalesce(o.qty, 0), coalesce(o.subtotal, 0)::bigint,
         coalesce(o.delivery, 0)::bigint, coalesce(o.points, 0)::bigint, coalesce(o.total, 0)::bigint,
         coalesce(c.amount, 0)::bigint
    from days
    left join o on o.day = days.day
    left join c on c.day = days.day
   order by days.day;
end $$;

-- ---------------------------------------------------------------------------
-- Sales by product / variant
-- ---------------------------------------------------------------------------
create or replace function public.admin_sales_by_variant(p_from timestamptz, p_to timestamptz)
returns table (
  product_id uuid, variant_id uuid, product_name text, variant_label text, sku text,
  qty integer, revenue bigint, order_count integer
)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_staff() then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  return query
  select (array_agg(i.product_id))[1],
         i.variant_id,
         max(i.product_name),
         max(i.variant_label),
         max(i.sku),
         sum(i.quantity)::integer,
         sum(i.line_total)::bigint,
         count(distinct i.order_id)::integer
    from public.order_items i
    join public.orders o on o.id = i.order_id
   where o.status in ('paid', 'processing', 'shipped', 'delivered')
     and o.paid_at >= p_from and o.paid_at < p_to
   group by i.variant_id, coalesce(i.variant_id::text, i.sku, i.product_name)
   order by 7 desc;
end $$;

-- ---------------------------------------------------------------------------
-- Sales by category
-- ---------------------------------------------------------------------------
create or replace function public.admin_sales_by_category(p_from timestamptz, p_to timestamptz)
returns table (category_id uuid, category_name text, qty integer, revenue bigint, order_count integer)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_staff() then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  return query
  select c.id,
         coalesce(max(c.name), 'Ангилалгүй'),
         sum(i.quantity)::integer,
         sum(i.line_total)::bigint,
         count(distinct i.order_id)::integer
    from public.order_items i
    join public.orders o on o.id = i.order_id
    left join public.products p on p.id = i.product_id
    left join public.categories c on c.id = p.category_id
   where o.status in ('paid', 'processing', 'shipped', 'delivered')
     and o.paid_at >= p_from and o.paid_at < p_to
   group by c.id
   order by 4 desc;
end $$;

-- ---------------------------------------------------------------------------
-- Top customers (by phone, so guest checkouts are counted too)
-- ---------------------------------------------------------------------------
create or replace function public.admin_top_customers(p_from timestamptz, p_to timestamptz, p_limit integer default 50)
returns table (
  phone text, customer_name text, user_id uuid, order_count integer, total bigint, last_order_at timestamptz
)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_staff() then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  return query
  select o.phone,
         (array_agg(o.customer_name order by o.paid_at desc))[1],
         (array_agg(o.user_id order by o.paid_at desc) filter (where o.user_id is not null))[1],
         count(*)::integer,
         sum(o.total)::bigint,
         max(o.paid_at)
    from public.orders o
   where o.status in ('paid', 'processing', 'shipped', 'delivered')
     and o.paid_at >= p_from and o.paid_at < p_to
   group by o.phone
   order by 5 desc
   limit greatest(1, least(coalesce(p_limit, 50), 1000));
end $$;

-- ---------------------------------------------------------------------------
-- CNC funnel: requests created in range, how many reached each status, where they are now
-- ---------------------------------------------------------------------------
create or replace function public.admin_cnc_funnel(p_from timestamptz, p_to timestamptz)
returns table (status public.cnc_status, reached integer, current_count integer, quote_total bigint)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_staff() then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  return query
  with r as (
    select c.id, c.status, c.quote_amount from public.cnc_requests c
     where c.created_at >= p_from and c.created_at < p_to
  )
  select s.status,
         (select count(*)::integer from r
           where s.status = 'received'
              or r.status = s.status
              or exists (select 1 from public.cnc_events e where e.cnc_request_id = r.id and e.status = s.status)),
         (select count(*)::integer from r where r.status = s.status),
         (select coalesce(sum(r.quote_amount), 0)::bigint from r where r.status = s.status)
    from unnest(enum_range(null::public.cnc_status)) as s(status);
end $$;

revoke execute on function public.admin_finance_summary(timestamptz, timestamptz) from public, anon;
revoke execute on function public.admin_sales_by_day(timestamptz, timestamptz) from public, anon;
revoke execute on function public.admin_sales_by_variant(timestamptz, timestamptz) from public, anon;
revoke execute on function public.admin_sales_by_category(timestamptz, timestamptz) from public, anon;
revoke execute on function public.admin_top_customers(timestamptz, timestamptz, integer) from public, anon;
revoke execute on function public.admin_cnc_funnel(timestamptz, timestamptz) from public, anon;
grant execute on function public.admin_finance_summary(timestamptz, timestamptz) to authenticated;
grant execute on function public.admin_sales_by_day(timestamptz, timestamptz) to authenticated;
grant execute on function public.admin_sales_by_variant(timestamptz, timestamptz) to authenticated;
grant execute on function public.admin_sales_by_category(timestamptz, timestamptz) to authenticated;
grant execute on function public.admin_top_customers(timestamptz, timestamptz, integer) to authenticated;
grant execute on function public.admin_cnc_funnel(timestamptz, timestamptz) to authenticated;

-- ---------------------------------------------------------------------------
-- Marketing opt-out
-- ---------------------------------------------------------------------------
alter table public.profiles add column if not exists marketing_opt_out boolean not null default false;

-- ---------------------------------------------------------------------------
-- SMS broadcasts
-- ---------------------------------------------------------------------------
create table if not exists public.broadcasts (
  id uuid primary key default gen_random_uuid(),
  created_by uuid references auth.users (id) on delete set null,
  segment jsonb not null,
  text text not null check (char_length(text) between 1 and 1000),
  recipient_count integer not null default 0,
  sent_count integer not null default 0,
  failed_count integer not null default 0,
  sms_parts integer not null default 1,
  status text not null default 'sending' check (status in ('sending', 'sent', 'partial', 'failed')),
  error text,
  created_at timestamptz not null default now(),
  finished_at timestamptz
);
create index if not exists broadcasts_created_at_idx on public.broadcasts (created_at desc);

alter table public.broadcasts enable row level security;
drop policy if exists "broadcasts: staff read" on public.broadcasts;
create policy "broadcasts: staff read" on public.broadcasts
  for select using (public.is_staff());
drop policy if exists "broadcasts: super_admin write" on public.broadcasts;
create policy "broadcasts: super_admin write" on public.broadcasts
  for all using (public.is_super_admin()) with check (public.is_super_admin());

-- Recipients for a segment: distinct valid 8-digit numbers, minus opted-out profiles.
--   all      registered customers with a phone + phones from paid orders (guests included)
--   recent   phones from orders paid in the last p_days days
--   never    registered customers with a phone and no paid order (by account or phone)
create or replace function public.admin_broadcast_recipients(p_segment text, p_days integer default 30)
returns table (phone text)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_super_admin() then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  if p_segment not in ('all', 'recent', 'never') then
    raise exception 'INVALID_SEGMENT' using errcode = 'P0001';
  end if;
  return query
  with candidates as (
    select public.normalize_phone(pr.phone) as phone
      from public.profiles pr
     where p_segment in ('all', 'never') and pr.role = 'customer' and pr.phone is not null
       and (p_segment = 'all' or not exists (
         select 1 from public.orders o
          where o.paid_at is not null
            and (o.user_id = pr.id or o.phone = public.normalize_phone(pr.phone))
       ))
    union
    select public.normalize_phone(o.phone)
      from public.orders o
     where o.paid_at is not null
       and (p_segment = 'all'
            or (p_segment = 'recent'
                and o.paid_at >= now() - make_interval(days => greatest(1, least(coalesce(p_days, 30), 3650)))))
  )
  select distinct c.phone from candidates c
   where c.phone ~ '^[6-9][0-9]{7}$'
     and not exists (
       select 1 from public.profiles pr
        where pr.marketing_opt_out and public.normalize_phone(pr.phone) = c.phone
     )
   order by c.phone;
end $$;

revoke execute on function public.admin_broadcast_recipients(text, integer) from public, anon;
grant execute on function public.admin_broadcast_recipients(text, integer) to authenticated;

-- Opted-out numbers, used to filter a pasted list of phone numbers.
create or replace function public.admin_opted_out_phones(p_phones text[])
returns table (phone text)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_super_admin() then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  return query
  select distinct public.normalize_phone(pr.phone)
    from public.profiles pr
   where pr.marketing_opt_out and pr.phone is not null
     and public.normalize_phone(pr.phone) = any (p_phones);
end $$;

revoke execute on function public.admin_opted_out_phones(text[]) from public, anon;
grant execute on function public.admin_opted_out_phones(text[]) to authenticated;
