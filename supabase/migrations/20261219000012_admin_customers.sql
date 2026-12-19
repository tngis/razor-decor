-- Admin: customers list aggregation, loyalty stats, and an audit column for
-- manual point adjustments.
--
-- Both functions are SECURITY DEFINER (they aggregate across all users) and
-- therefore check the caller themselves: staff via their session (is_staff()),
-- or the service role.

-- ---------------------------------------------------------------------------
-- Who made a manual adjustment (null for system-generated rows)
-- ---------------------------------------------------------------------------
alter table public.loyalty_ledger
  add column if not exists created_by uuid references auth.users (id) on delete set null;

create index if not exists loyalty_ledger_created_idx on public.loyalty_ledger (created_at desc);

-- ---------------------------------------------------------------------------
-- admin_customers: one page of profiles with order aggregates.
-- "Spend" counts orders that were paid and not cancelled/returned.
-- ---------------------------------------------------------------------------
create or replace function public.admin_customers(
  p_search text default null,
  p_role public.user_role default null,
  p_sort text default 'recent',
  p_limit integer default 50,
  p_offset integer default 0
)
returns table (
  id uuid,
  phone text,
  full_name text,
  email text,
  role public.user_role,
  points_balance integer,
  created_at timestamptz,
  order_count bigint,
  paid_order_count bigint,
  paid_total bigint,
  last_order_at timestamptz,
  total_count bigint
)
language plpgsql stable security definer set search_path = public as $$
declare
  v_q text := nullif(btrim(coalesce(p_search, '')), '');
  v_digits text;
begin
  if not (public.is_staff() or coalesce(auth.jwt() ->> 'role', '') = 'service_role') then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if v_q is not null then
    -- Treat the input literally in ILIKE.
    v_q := replace(replace(replace(v_q, '\', '\\'), '%', '\%'), '_', '\_');
    v_digits := nullif(regexp_replace(v_q, '\D', '', 'g'), '');
  end if;

  return query
  with base as (
    select p.*
      from public.profiles p
     where (p_role is null or p.role = p_role)
       and (
         v_q is null
         or p.full_name ilike '%' || v_q || '%'
         or p.email ilike '%' || v_q || '%'
         or (v_digits is not null and p.phone like '%' || v_digits || '%')
       )
  ),
  agg as (
    select b.id,
           count(o.id) as order_count,
           count(o.id) filter (where o.status in ('paid', 'processing', 'shipped', 'delivered')) as paid_order_count,
           coalesce(sum(o.total) filter (where o.status in ('paid', 'processing', 'shipped', 'delivered')), 0)::bigint as paid_total,
           max(o.created_at) as last_order_at
      from base b
      left join public.orders o on o.user_id = b.id
     group by b.id
  )
  select b.id, b.phone, b.full_name, b.email, b.role, b.points_balance, b.created_at,
         a.order_count, a.paid_order_count, a.paid_total, a.last_order_at,
         count(*) over () as total_count
    from base b
    join agg a on a.id = b.id
   order by
     case when p_sort = 'spend' then a.paid_total end desc nulls last,
     case when p_sort = 'orders' then a.order_count end desc nulls last,
     case when p_sort = 'last_order' then a.last_order_at end desc nulls last,
     case when p_sort = 'points' then b.points_balance end desc nulls last,
     b.created_at desc,
     b.id
   limit least(greatest(coalesce(p_limit, 50), 1), 200)
  offset greatest(coalesce(p_offset, 0), 0);
end $$;

revoke execute on function public.admin_customers(text, public.user_role, text, integer, integer) from public, anon;
grant execute on function public.admin_customers(text, public.user_role, text, integer, integer) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- admin_loyalty_stats: totals all-time and since p_since, per reason.
-- ---------------------------------------------------------------------------
create or replace function public.admin_loyalty_stats(p_since timestamptz default now() - interval '30 days')
returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v jsonb;
begin
  if not (public.is_staff() or coalesce(auth.jwt() ->> 'role', '') = 'service_role') then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'issued', coalesce(sum(delta) filter (where delta > 0), 0),
    'redeemed', coalesce(-sum(delta) filter (where delta < 0), 0),
    'issued_recent', coalesce(sum(delta) filter (where delta > 0 and created_at >= p_since), 0),
    'redeemed_recent', coalesce(-sum(delta) filter (where delta < 0 and created_at >= p_since), 0),
    'outstanding', (select coalesce(sum(points_balance), 0) from public.profiles),
    'holders', (select count(*) from public.profiles where points_balance > 0),
    'by_reason', coalesce((
      select jsonb_agg(jsonb_build_object(
               'reason', r.reason,
               'count', r.cnt,
               'total', r.total,
               'count_recent', r.cnt_recent,
               'total_recent', r.total_recent
             ) order by r.reason)
        from (
          select reason,
                 count(*) as cnt,
                 sum(delta) as total,
                 count(*) filter (where created_at >= p_since) as cnt_recent,
                 coalesce(sum(delta) filter (where created_at >= p_since), 0) as total_recent
            from public.loyalty_ledger
           group by reason
        ) r
    ), '[]'::jsonb)
  ) into v
  from public.loyalty_ledger;

  return v;
end $$;

revoke execute on function public.admin_loyalty_stats(timestamptz) from public, anon;
grant execute on function public.admin_loyalty_stats(timestamptz) to authenticated, service_role;
