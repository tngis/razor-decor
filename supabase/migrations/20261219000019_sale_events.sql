-- Sale events (Хямдралын арга хэмжээ): time-boxed discounts on products or
-- individual variants. Feature flag `sale_events`.
--
-- Pricing rule lives in ONE place: public.variant_sale_prices() (and its
-- single-variant wrapper public.effective_variant_price()). The storefront
-- reads it through RPC for display, and create_order() charges with it, so the
-- shown price and the charged price cannot drift apart.
--
--   * Candidate discounts: every item of an ACTIVE event whose window contains
--     the timestamp (starts_at <= at < ends_at), targeting the variant itself or
--     its whole product.
--   * percent: round(price * (100 - value) / 100); fixed: price - value.
--   * A candidate counts only if 1 <= sale_price < price.
--   * Best candidate = lowest sale_price, then higher priority, then the
--     later-starting event, then event id (deterministic).
--   * Flag off -> no candidates -> base price everywhere.
--
-- Expand-only: new tables/functions, two nullable columns on order_items, and
-- create_order() re-created with the same signature and return shape.
-- Self-contained: can be run inside a transaction and rolled back.

insert into public.feature_flags (key, enabled, description)
values ('sale_events', true, 'Хямдралын арга хэмжээ (хугацаат хямдрал, /sale хуудас)')
on conflict (key) do nothing;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
create table if not exists public.sale_events (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) between 1 and 80),
  description text check (description is null or length(description) <= 500),
  banner_url text check (banner_url is null or length(banner_url) <= 1000),
  starts_at timestamptz not null,
  ends_at timestamptz not null,       -- exclusive bound
  is_active boolean not null default false,
  priority integer not null default 0 check (priority between -1000 and 1000),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint sale_events_window check (ends_at > starts_at)
);
create index if not exists sale_events_live_idx on public.sale_events (starts_at, ends_at) where is_active;
drop trigger if exists sale_events_updated_at on public.sale_events;
create trigger sale_events_updated_at before update on public.sale_events
  for each row execute function public.set_updated_at();

-- One row targets either a whole product (all its variants) or one variant.
create table if not exists public.sale_event_items (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.sale_events (id) on delete cascade,
  product_id uuid references public.products (id) on delete cascade,
  variant_id uuid references public.product_variants (id) on delete cascade,
  discount_type text not null check (discount_type in ('percent', 'fixed')),
  value integer not null,
  created_at timestamptz not null default now(),
  constraint sale_event_items_target check (num_nonnulls(product_id, variant_id) = 1),
  constraint sale_event_items_value check (
    (discount_type = 'percent' and value between 1 and 90)
    or (discount_type = 'fixed' and value > 0)
  )
);
create unique index if not exists sale_event_items_event_product_uq
  on public.sale_event_items (event_id, product_id) where product_id is not null;
create unique index if not exists sale_event_items_event_variant_uq
  on public.sale_event_items (event_id, variant_id) where variant_id is not null;
create index if not exists sale_event_items_product_idx on public.sale_event_items (product_id) where product_id is not null;
create index if not exists sale_event_items_variant_idx on public.sale_event_items (variant_id) where variant_id is not null;

-- Order history: what the price was before the sale, and which event applied.
-- RESTRICT so an event that priced an order can never be deleted (the admin
-- deactivates it instead).
alter table public.order_items add column if not exists original_unit_price integer;
alter table public.order_items add column if not exists sale_event_id uuid
  references public.sale_events (id) on delete restrict;
create index if not exists order_items_sale_event_idx on public.order_items (sale_event_id) where sale_event_id is not null;

-- ---------------------------------------------------------------------------
-- RLS: anyone reads LIVE events (and their items); staff read/write all.
-- Scheduled events stay private until they start.
-- ---------------------------------------------------------------------------
alter table public.sale_events enable row level security;
alter table public.sale_event_items enable row level security;

drop policy if exists "sale_events: public read live" on public.sale_events;
create policy "sale_events: public read live" on public.sale_events
  for select using ((is_active and starts_at <= now() and ends_at > now()) or public.is_staff());
drop policy if exists "sale_events: staff write" on public.sale_events;
create policy "sale_events: staff write" on public.sale_events
  for all using (public.is_staff()) with check (public.is_staff());

drop policy if exists "sale_event_items: public read live" on public.sale_event_items;
create policy "sale_event_items: public read live" on public.sale_event_items
  for select using (
    public.is_staff() or exists (
      select 1 from public.sale_events e
       where e.id = event_id and e.is_active and e.starts_at <= now() and e.ends_at > now()
    )
  );
drop policy if exists "sale_event_items: staff write" on public.sale_event_items;
create policy "sale_event_items: staff write" on public.sale_event_items
  for all using (public.is_staff()) with check (public.is_staff());

grant select on public.sale_events, public.sale_event_items to anon, authenticated;
grant insert, update, delete on public.sale_events, public.sale_event_items to authenticated;
grant all on public.sale_events, public.sale_event_items to service_role;

-- ---------------------------------------------------------------------------
-- Pricing
-- ---------------------------------------------------------------------------
create or replace function public.sale_events_enabled() returns boolean
language sql stable set search_path = public as $$
  select coalesce((select enabled from public.feature_flags where key = 'sale_events'), false)
$$;

-- Discounted price for one rule, or null when the rule would not lower the
-- price to a valid amount (>= 1 and < price).
create or replace function public.sale_discounted_price(p_price integer, p_type text, p_value integer)
returns integer
language sql immutable set search_path = public as $$
  select case when x.sp >= 1 and x.sp < p_price then x.sp end
    from (
      select case p_type
               when 'percent' then round(p_price::numeric * (100 - p_value) / 100)::integer
               when 'fixed' then p_price - p_value
             end as sp
    ) x
$$;

-- Best live sale per variant. Only variants that ARE on sale are returned.
-- p_variant_ids null -> every variant (storefront listing).
-- SECURITY INVOKER: anon callers see only live events through RLS; create_order
-- (security definer) sees everything and applies the same window filter.
create or replace function public.variant_sale_prices(
  p_variant_ids uuid[] default null,
  p_at timestamptz default now()
) returns table (
  variant_id uuid,
  price integer,
  sale_price integer,
  sale_event_id uuid,
  sale_event_name text,
  sale_ends_at timestamptz
)
language sql stable set search_path = public as $$
  select distinct on (v.id)
         v.id, v.price, c.sp, e.id, e.name, e.ends_at
    from public.sale_event_items i
    join public.sale_events e on e.id = i.event_id
    join public.product_variants v
      on v.id = i.variant_id or (i.variant_id is null and v.product_id = i.product_id)
   cross join lateral (select public.sale_discounted_price(v.price, i.discount_type, i.value) as sp) c
   where public.sale_events_enabled()
     and e.is_active and e.starts_at <= p_at and p_at < e.ends_at
     and (p_variant_ids is null or v.id = any (p_variant_ids))
     and c.sp is not null
   order by v.id, c.sp asc, e.priority desc, e.starts_at desc, e.id
$$;

-- Exactly one row per existing variant: base price + best sale (or nulls).
create or replace function public.effective_variant_price(
  p_variant_id uuid,
  p_at timestamptz default now()
) returns table (price integer, sale_price integer, sale_event_id uuid)
language sql stable set search_path = public as $$
  select v.price, s.sale_price, s.sale_event_id
    from public.product_variants v
    left join lateral public.variant_sale_prices(array[v.id], p_at) s on true
   where v.id = p_variant_id
$$;

revoke execute on function public.sale_events_enabled() from public;
revoke execute on function public.sale_discounted_price(integer, text, integer) from public;
revoke execute on function public.variant_sale_prices(uuid[], timestamptz) from public;
revoke execute on function public.effective_variant_price(uuid, timestamptz) from public;
grant execute on function public.sale_events_enabled() to anon, authenticated, service_role;
grant execute on function public.sale_discounted_price(integer, text, integer) to anon, authenticated, service_role;
grant execute on function public.variant_sale_prices(uuid[], timestamptz) to anon, authenticated, service_role;
grant execute on function public.effective_variant_price(uuid, timestamptz) to anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Admin: save an event and replace its items atomically.
--   p = { id?, name, description?, banner_url?, starts_at, ends_at, is_active,
--         priority, items: [{product_id?|variant_id?, discount_type, value}] }
-- ---------------------------------------------------------------------------
create or replace function public.admin_save_sale_event(p jsonb)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_id uuid := nullif(p ->> 'id', '')::uuid;
  v_items jsonb := coalesce(p -> 'items', '[]'::jsonb);
begin
  if not public.is_staff() then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  if jsonb_typeof(v_items) <> 'array' or jsonb_array_length(v_items) > 500 then
    raise exception 'INVALID_ITEMS' using errcode = 'P0001';
  end if;

  if v_id is null then
    insert into public.sale_events (name, description, banner_url, starts_at, ends_at, is_active, priority, created_by)
    values (btrim(p ->> 'name'), nullif(btrim(p ->> 'description'), ''), nullif(btrim(p ->> 'banner_url'), ''),
            (p ->> 'starts_at')::timestamptz, (p ->> 'ends_at')::timestamptz,
            coalesce((p ->> 'is_active')::boolean, false), coalesce((p ->> 'priority')::integer, 0), auth.uid())
    returning id into v_id;
  else
    update public.sale_events
       set name = btrim(p ->> 'name'),
           description = nullif(btrim(p ->> 'description'), ''),
           banner_url = nullif(btrim(p ->> 'banner_url'), ''),
           starts_at = (p ->> 'starts_at')::timestamptz,
           ends_at = (p ->> 'ends_at')::timestamptz,
           is_active = coalesce((p ->> 'is_active')::boolean, false),
           priority = coalesce((p ->> 'priority')::integer, 0)
     where id = v_id;
    if not found then
      raise exception 'EVENT_NOT_FOUND' using errcode = 'P0001';
    end if;
    delete from public.sale_event_items where event_id = v_id;
  end if;

  insert into public.sale_event_items (event_id, product_id, variant_id, discount_type, value)
  select v_id, nullif(e ->> 'product_id', '')::uuid, nullif(e ->> 'variant_id', '')::uuid,
         e ->> 'discount_type', (e ->> 'value')::integer
    from jsonb_array_elements(v_items) e;

  return v_id;
end $$;

revoke execute on function public.admin_save_sale_event(jsonb) from public, anon;
grant execute on function public.admin_save_sale_event(jsonb) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- create_order: identical to 20261219000003_rpc.sql except the unit price.
--   * Prices are resolved ONCE per variant (after the variant locks) through
--     effective_variant_price() into v_prices, and both the subtotal and the
--     order_items rows read from that map, so they always agree.
--   * unit_price = sale price when a live event applies, else variant price.
--   * order_items.original_unit_price / sale_event_id are filled only when a
--     sale applied (null otherwise).
--   * Points cap (least(.., v_subtotal)) and mark_order_paid's earn base
--     (subtotal - points_used) therefore use the discounted subtotal.
-- ---------------------------------------------------------------------------
create or replace function public.create_order(p jsonb)
returns table (order_id uuid, order_number text, order_total integer)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare
  v_user uuid := nullif(p ->> 'user_id', '')::uuid;
  v_items jsonb := p -> 'items';
  v_method jsonb;
  v_fee integer;
  v_subtotal integer := 0;
  v_points integer := greatest(coalesce((p ->> 'points_to_use')::integer, 0), 0);
  v_balance integer;
  v_total integer;
  v_ttl integer;
  v_order uuid;
  v_number text;
  v_prices jsonb;
  r record;
  it jsonb;
begin
  if v_items is null or jsonb_typeof(v_items) <> 'array' or jsonb_array_length(v_items) = 0 then
    raise exception 'EMPTY_CART' using errcode = 'P0001';
  end if;
  if jsonb_array_length(v_items) > 50 then
    raise exception 'TOO_MANY_ITEMS' using errcode = 'P0001';
  end if;

  select m into v_method
    from public.settings s, jsonb_array_elements(s.value) m
   where s.key = 'delivery_methods' and m ->> 'code' = p ->> 'delivery_method';
  if v_method is null then
    raise exception 'INVALID_DELIVERY_METHOD' using errcode = 'P0001';
  end if;
  v_fee := coalesce((v_method ->> 'fee')::integer, 0);

  select coalesce((value ->> 'ttl_minutes')::integer, 30) into v_ttl
    from public.settings where key = 'reservation';
  v_ttl := coalesce(v_ttl, 30);

  -- Lock every variant involved, in a stable order to avoid deadlocks,
  -- and check availability against the summed quantity per variant.
  for r in
    with wanted as (
      select (e ->> 'variant_id')::uuid as variant_id,
             sum((e ->> 'quantity')::integer) as qty
        from jsonb_array_elements(v_items) e
       group by 1
    )
    select v.id, v.stock, v.reserved, v.is_active as v_active, pr.is_active as p_active, w.qty
      from wanted w
      join public.product_variants v on v.id = w.variant_id
      join public.products pr on pr.id = v.product_id
     order by v.id
       for update of v
  loop
    if not (r.v_active and r.p_active) then
      raise exception 'VARIANT_UNAVAILABLE:%', r.id using errcode = 'P0001';
    end if;
    if r.qty <= 0 or r.qty > 999 then
      raise exception 'INVALID_QUANTITY:%', r.id using errcode = 'P0001';
    end if;
    if r.stock - r.reserved < r.qty then
      raise exception 'OUT_OF_STOCK:%', r.id using errcode = 'P0001';
    end if;
  end loop;

  -- Every requested variant must exist.
  if exists (
    select 1 from jsonb_array_elements(v_items) e
     where not exists (select 1 from public.product_variants v where v.id = (e ->> 'variant_id')::uuid)
  ) then
    raise exception 'VARIANT_NOT_FOUND' using errcode = 'P0001';
  end if;

  -- [sale_events] Resolve each variant's charged price once:
  -- { "<variant uuid>": {"unit": int, "orig": int|null, "event": uuid|null} }
  select coalesce(jsonb_object_agg(w.variant_id::text, jsonb_build_object(
           'unit', coalesce(ep.sale_price, ep.price),
           'orig', case when ep.sale_price is not null then ep.price end,
           'event', case when ep.sale_price is not null then ep.sale_event_id end
         )), '{}'::jsonb)
    into v_prices
    from (select distinct (e ->> 'variant_id')::uuid as variant_id from jsonb_array_elements(v_items) e) w
   cross join lateral public.effective_variant_price(w.variant_id) ep;

  select coalesce(sum((v_prices -> v.id::text ->> 'unit')::integer * (e ->> 'quantity')::integer), 0)::integer into v_subtotal
    from jsonb_array_elements(v_items) e
    join public.product_variants v on v.id = (e ->> 'variant_id')::uuid;

  -- Loyalty points (1 point = ₮1). Guests cannot redeem.
  if v_points > 0 then
    if v_user is null then
      raise exception 'POINTS_REQUIRE_LOGIN' using errcode = 'P0001';
    end if;
    select points_balance into v_balance from public.profiles where id = v_user for update;
    v_points := least(v_points, coalesce(v_balance, 0), v_subtotal);
  end if;

  v_total := v_subtotal + v_fee - v_points;
  v_number := public.next_order_number();

  insert into public.orders (
    number, user_id, customer_name, phone, email, shipping_address,
    delivery_method, delivery_fee, subtotal, points_used, total, note
  ) values (
    v_number, v_user, p ->> 'customer_name', public.normalize_phone(p ->> 'phone'),
    nullif(p ->> 'email', ''), coalesce(p -> 'shipping_address', '{}'::jsonb),
    p ->> 'delivery_method', v_fee, v_subtotal, v_points, v_total, nullif(p ->> 'note', '')
  ) returning id into v_order;

  for it in select * from jsonb_array_elements(v_items) loop
    insert into public.order_items (
      order_id, product_id, variant_id, product_name, variant_label, sku, image_url,
      unit_price, quantity, line_total, customization,
      original_unit_price, sale_event_id
    )
    select v_order, pr.id, v.id, pr.name,
           (select string_agg(val, ' · ' order by key) from jsonb_each_text(v.options) as o(key, val)),
           v.sku,
           coalesce(v.image_url, (select url from public.product_images i
                                   where i.product_id = pr.id order by position limit 1)),
           (vp ->> 'unit')::integer, (it ->> 'quantity')::integer,
           (vp ->> 'unit')::integer * (it ->> 'quantity')::integer,
           it -> 'customization',
           (vp ->> 'orig')::integer, (vp ->> 'event')::uuid
      from public.product_variants v
      join public.products pr on pr.id = v.product_id
     cross join lateral (select v_prices -> v.id::text as vp) x
     where v.id = (it ->> 'variant_id')::uuid;
  end loop;

  insert into public.inventory_reservations (order_id, variant_id, quantity, expires_at)
  select v_order, (e ->> 'variant_id')::uuid, sum((e ->> 'quantity')::integer),
         now() + make_interval(mins => v_ttl)
    from jsonb_array_elements(v_items) e
   group by 2;

  update public.product_variants v
     set reserved = v.reserved + r2.qty
    from (select variant_id, quantity as qty from public.inventory_reservations
           where order_id = v_order) r2
   where v.id = r2.variant_id;

  if v_points > 0 then
    insert into public.loyalty_ledger (user_id, delta, reason, order_id, note)
    values (v_user, -v_points, 'order_redeemed', v_order, v_number);
  end if;

  insert into public.order_events (order_id, status) values (v_order, 'pending_payment');

  return query select v_order, v_number, v_total;
end $$;

-- create or replace keeps existing grants; restate them so this file is
-- correct on its own.
revoke execute on function public.create_order(jsonb) from public, anon, authenticated;
grant execute on function public.create_order(jsonb) to service_role;
