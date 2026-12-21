-- =============================================================================
-- Delivery like Vonscent: address-derived zones, delivery day, blackout days,
-- prepared flag, admin note, idempotent order placement.
--
--   settings.shipping         { zones: [{code,name,fee,deliverable,remote,areas[]}],
--                               pickup: {enabled,label,note} }
--   settings.deliveryBlackout { days: ["yyyy-MM-dd", …] }
--
-- Zone *resolution* (address -> zone -> fee) runs in the Next.js route with the
-- shared TS helpers (src/lib/geo); create_order() is service-role only, so the
-- fee it receives is trusted. Delivery-day rules (lead time, horizon,
-- blackout) are enforced here because they are the authoritative check.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Settings
-- ---------------------------------------------------------------------------
insert into public.settings (key, value) values
  ('shipping', '{
     "zones": [
       {"code": "A", "name": "А бүс (хотын төв)", "fee": 5000, "deliverable": true, "remote": false,
        "areas": ["MN1107", "MN1119", "MN1125", "MN1122"]},
       {"code": "B", "name": "Б бүс (алслагдсан хороолол)", "fee": 7000, "deliverable": true, "remote": false,
        "areas": ["MN1110", "MN1116"]},
       {"code": "C", "name": "В бүс (захын хороолол)", "fee": 9000, "deliverable": true, "remote": false,
        "areas": []},
       {"code": "R", "name": "Орон нутаг", "fee": 10000, "deliverable": true, "remote": true,
        "areas": ["MN1113", "MN1101", "MN1104"]},
       {"code": "X", "name": "Хүргэлт хийхгүй", "fee": 0, "deliverable": false, "remote": false,
        "areas": []}
     ],
     "pickup": {"enabled": true, "label": "Үйлдвэрээс очиж авах",
                "note": "Захиалга бэлэн болмогц SMS-ээр мэдэгдэнэ."}
   }'),
  ('deliveryBlackout', '{"days": []}')
on conflict (key) do nothing;

-- ---------------------------------------------------------------------------
-- Orders
-- ---------------------------------------------------------------------------
alter table public.orders
  add column if not exists deliver_on date,
  add column if not exists ship_zone text,
  add column if not exists prepared_at timestamptz,
  add column if not exists prepared_by uuid references auth.users (id) on delete set null,
  add column if not exists request_id uuid;

create unique index if not exists orders_request_id_key on public.orders (request_id) where request_id is not null;
create index if not exists orders_deliver_on_idx on public.orders (deliver_on);

-- One internal note per order, staff only.
create table if not exists public.order_admin_notes (
  order_id uuid primary key references public.orders (id) on delete cascade,
  note text not null check (char_length(note) between 1 and 2000),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null
);
alter table public.order_admin_notes enable row level security;
drop policy if exists "order_admin_notes: staff" on public.order_admin_notes;
create policy "order_admin_notes: staff" on public.order_admin_notes
  for all using (public.is_staff()) with check (public.is_staff());
revoke all on public.order_admin_notes from anon;

-- ---------------------------------------------------------------------------
-- Addresses: аймаг/хот -> сум/дүүрэг -> хороо. `province` now always holds the
-- аймаг or «Улаанбаатар», `district` the сум/дүүрэг, `khoroo` the number.
-- ---------------------------------------------------------------------------
alter table public.addresses add column if not exists khoroo integer check (khoroo between 1 and 99);

-- Old rows put the UB district in `province` and «12-р хороо» in `district`.
update public.addresses
   set khoroo = nullif(substring(district from '(\d+)'), '')::integer,
       district = province,
       province = 'Улаанбаатар'
 where province in ('Багануур','Багахангай','Баянгол','Баянзүрх','Налайх','Сонгинохайрхан','Сүхбаатар','Хан-Уул','Чингэлтэй');
update public.addresses set province = 'Сүхбаатар' where province = 'Сүхбаатар аймаг';

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create or replace function public.ub_today() returns date
language sql stable as $$ select (now() at time zone 'Asia/Ulaanbaatar')::date $$;

-- ---------------------------------------------------------------------------
-- create_order: fee/zone from the route, delivery-day validation, expected
-- total guard and request-id idempotency. Item pricing is unchanged (000019).
-- ---------------------------------------------------------------------------
create or replace function public.create_order(p jsonb)
returns table (order_id uuid, order_number text, order_total integer)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare
  v_user uuid := nullif(p ->> 'user_id', '')::uuid;
  v_items jsonb := p -> 'items';
  v_request uuid := nullif(p ->> 'request_id', '')::uuid;
  v_method text := coalesce(nullif(p ->> 'delivery_method', ''), 'delivery');
  v_fee integer := greatest(coalesce((p ->> 'delivery_fee')::integer, 0), 0);
  v_deliver date := nullif(p ->> 'deliver_on', '')::date;
  v_expected integer := nullif(p ->> 'expected_total', '')::integer;
  v_lead integer;
  v_earliest date;
  v_latest date;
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
  -- Same request retried (double click, flaky network): hand back the first order.
  if v_request is not null then
    return query select o.id, o.number, o.total from public.orders o where o.request_id = v_request;
    if found then return; end if;
  end if;

  if v_items is null or jsonb_typeof(v_items) <> 'array' or jsonb_array_length(v_items) = 0 then
    raise exception 'EMPTY_CART' using errcode = 'P0001';
  end if;
  if jsonb_array_length(v_items) > 50 then
    raise exception 'TOO_MANY_ITEMS' using errcode = 'P0001';
  end if;
  if v_method not in ('delivery', 'pickup') then
    raise exception 'INVALID_DELIVERY_METHOD' using errcode = 'P0001';
  end if;
  if v_method = 'pickup' then
    v_fee := 0;
  end if;

  select coalesce((value ->> 'ttl_minutes')::integer, 30) into v_ttl
    from public.settings where key = 'reservation';
  v_ttl := coalesce(v_ttl, 30);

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

  if exists (
    select 1 from jsonb_array_elements(v_items) e
     where not exists (select 1 from public.product_variants v where v.id = (e ->> 'variant_id')::uuid)
  ) then
    raise exception 'VARIANT_NOT_FOUND' using errcode = 'P0001';
  end if;

  -- Delivery day: from tomorrow + the longest made-to-order lead time in the
  -- cart, up to 14 days after that, never on a blackout day. Pickup has no day.
  if v_method = 'delivery' then
    select coalesce(max(pr.lead_time_days), 0) into v_lead
      from jsonb_array_elements(v_items) e
      join public.product_variants v on v.id = (e ->> 'variant_id')::uuid
      join public.products pr on pr.id = v.product_id;
    v_earliest := public.ub_today() + 1 + v_lead;
    v_latest := v_earliest + 13;
    if v_deliver is null then
      raise exception 'DELIVERY_DAY_REQUIRED' using errcode = 'P0001';
    end if;
    if v_deliver < v_earliest or v_deliver > v_latest then
      raise exception 'DELIVERY_DAY_INVALID:%', v_earliest using errcode = 'P0001';
    end if;
    if exists (
      select 1 from public.settings s, jsonb_array_elements_text(coalesce(s.value -> 'days', '[]'::jsonb)) d
       where s.key = 'deliveryBlackout' and d = to_char(v_deliver, 'YYYY-MM-DD')
    ) then
      raise exception 'DELIVERY_DAY_BLOCKED' using errcode = 'P0001';
    end if;
  else
    v_deliver := null;
  end if;

  -- [sale_events] charged price per variant (unchanged from 000019).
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

  if v_points > 0 then
    if v_user is null then
      raise exception 'POINTS_REQUIRE_LOGIN' using errcode = 'P0001';
    end if;
    select points_balance into v_balance from public.profiles where id = v_user for update;
    v_points := least(v_points, coalesce(v_balance, 0), v_subtotal);
  end if;

  v_total := v_subtotal + v_fee - v_points;

  -- The customer confirmed a total; if prices or points moved since, ask again.
  if v_expected is not null and v_expected <> v_total then
    raise exception 'TOTAL_CHANGED:%', v_total using errcode = 'P0001';
  end if;

  v_number := public.next_order_number();

  insert into public.orders (
    number, user_id, customer_name, phone, email, shipping_address,
    delivery_method, delivery_fee, subtotal, points_used, total, note,
    deliver_on, ship_zone, request_id
  ) values (
    v_number, v_user, p ->> 'customer_name', public.normalize_phone(p ->> 'phone'),
    nullif(p ->> 'email', ''), coalesce(p -> 'shipping_address', '{}'::jsonb),
    v_method, v_fee, v_subtotal, v_points, v_total, nullif(p ->> 'note', ''),
    v_deliver, case when v_method = 'delivery' then nullif(p ->> 'ship_zone', '') end, v_request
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

revoke execute on function public.create_order(jsonb) from public, anon, authenticated;
grant execute on function public.create_order(jsonb) to service_role;

-- ---------------------------------------------------------------------------
-- Staff status changes (Vonscent state machine on Razor's statuses):
--   paid        -> processing («Бэлдсэн»), cancelled
--   processing  -> paid («Бэлдсэнийг буцаах»), shipped, cancelled
--   shipped     -> delivered, processing («Хүргэлтээс буцаасан»), cancelled
--   delivered   -> returned; shipped (super_admin recovery)
-- Cancelling a paid order puts its stock back and refunds redeemed points.
-- ---------------------------------------------------------------------------
create or replace function public.staff_set_order_status(
  p_order_id uuid, p_status public.order_status, p_note text default null
) returns void
language plpgsql security definer set search_path = public as $$
declare
  o public.orders;
  cur public.order_status;
begin
  if not public.is_staff() then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  select * into o from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'ORDER_NOT_FOUND' using errcode = 'P0001';
  end if;
  cur := o.status;
  if p_status = cur then
    return;
  end if;
  if p_status = 'pending_payment' or (p_status = 'paid' and cur <> 'processing') then
    raise exception 'USE_PAYMENT_FLOW' using errcode = 'P0001';
  end if;
  if p_status = 'cancelled' and cur = 'pending_payment' then
    perform public.cancel_order(p_order_id, p_note);
    return;
  end if;
  if not (
    (cur = 'paid' and p_status in ('processing', 'cancelled')) or
    (cur = 'processing' and p_status in ('paid', 'shipped', 'cancelled')) or
    (cur = 'shipped' and p_status in ('delivered', 'processing', 'cancelled')) or
    (cur = 'delivered' and p_status = 'returned') or
    (cur = 'delivered' and p_status = 'shipped' and public.is_super_admin())
  ) then
    raise exception 'INVALID_TRANSITION:%->%', cur, p_status using errcode = 'P0001';
  end if;

  if p_status = 'cancelled' then
    -- Paid stock was already taken out of `stock` by mark_order_paid; put it back.
    perform 1 from public.product_variants v
      join public.order_items oi on oi.variant_id = v.id
     where oi.order_id = o.id
     order by v.id
       for update of v;
    update public.product_variants v
       set stock = v.stock + s.qty
      from (select variant_id, sum(quantity) qty from public.order_items
             where order_id = o.id and variant_id is not null group by 1) s
     where v.id = s.variant_id;
    update public.products pr
       set sold_count = greatest(pr.sold_count - s.qty, 0)
      from (select product_id, sum(quantity) qty from public.order_items
             where order_id = o.id and product_id is not null group by 1) s
     where pr.id = s.product_id;
    if o.points_used > 0 and o.user_id is not null then
      insert into public.loyalty_ledger (user_id, delta, reason, order_id, note)
      values (o.user_id, o.points_used, 'order_refund', o.id, o.number);
    end if;
  end if;

  update public.orders
     set status = p_status,
         cancelled_at = case when p_status = 'cancelled' then now() else cancelled_at end,
         prepared_at = case
           when p_status = 'processing' and cur = 'paid' then now()
           when p_status = 'paid' then null
           else prepared_at end,
         prepared_by = case
           when p_status = 'processing' and cur = 'paid' then auth.uid()
           when p_status = 'paid' then null
           else prepared_by end
   where id = p_order_id;
  insert into public.order_events (order_id, status, note, created_by)
  values (p_order_id, p_status, p_note, auth.uid());
end $$;

revoke execute on function public.staff_set_order_status(uuid, public.order_status, text) from public, anon;
grant execute on function public.staff_set_order_status(uuid, public.order_status, text) to authenticated;
