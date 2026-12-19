-- Transactional business logic. All functions here are SECURITY DEFINER and
-- only executable by service_role unless stated otherwise: the Next.js route
-- handlers validate input with Zod and authenticate the caller, then call
-- these with the service-role client.

-- ---------------------------------------------------------------------------
-- Order numbers: RD-YYMMDD-00001 (Ulaanbaatar date)
-- ---------------------------------------------------------------------------
create or replace function public.next_order_number() returns text
language sql volatile as $$
  select 'RD-' || to_char(now() at time zone 'Asia/Ulaanbaatar', 'YYMMDD') || '-'
         || lpad(nextval('public.order_number_seq')::text, 5, '0')
$$;

create or replace function public.next_cnc_number() returns text
language sql volatile as $$
  select 'CNC-' || to_char(now() at time zone 'Asia/Ulaanbaatar', 'YYMMDD') || '-'
         || lpad(nextval('public.cnc_number_seq')::text, 4, '0')
$$;

-- ---------------------------------------------------------------------------
-- create_order
--   p jsonb = {
--     user_id?, customer_name, phone, email?, shipping_address, delivery_method,
--     note?, points_to_use?, items: [{variant_id, quantity, customization?}]
--   }
-- Prices, fees and points are computed here from the database, never trusted
-- from the client. Stock is reserved (not decremented) until payment.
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

  select coalesce(sum(v.price * (e ->> 'quantity')::integer), 0)::integer into v_subtotal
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
      unit_price, quantity, line_total, customization
    )
    select v_order, pr.id, v.id, pr.name,
           (select string_agg(val, ' · ' order by key) from jsonb_each_text(v.options) as o(key, val)),
           v.sku,
           coalesce(v.image_url, (select url from public.product_images i
                                   where i.product_id = pr.id order by position limit 1)),
           v.price, (it ->> 'quantity')::integer, v.price * (it ->> 'quantity')::integer,
           it -> 'customization'
      from public.product_variants v
      join public.products pr on pr.id = v.product_id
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

-- ---------------------------------------------------------------------------
-- mark_order_paid: idempotent. Commits reservations, awards points.
-- ---------------------------------------------------------------------------
create or replace function public.mark_order_paid(p_order_id uuid, p_payment_id uuid default null)
returns boolean
language plpgsql security definer set search_path = public as $$
declare
  o public.orders;
  v_rate numeric;
  v_earned integer;
begin
  select * into o from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'ORDER_NOT_FOUND' using errcode = 'P0001';
  end if;
  if o.status <> 'pending_payment' then
    -- Already processed (or cancelled; a paid-after-cancel is flagged for staff).
    if o.status = 'cancelled' then
      insert into public.order_events (order_id, status, note)
      values (o.id, 'cancelled', 'Цуцлагдсан захиалгад төлбөр орж ирсэн. Шалгана уу.');
    end if;
    return false;
  end if;

  -- Lock the variants, then move reserved -> sold.
  perform 1 from public.product_variants v
    join public.inventory_reservations r on r.variant_id = v.id
   where r.order_id = o.id and r.status = 'active'
   order by v.id
     for update of v;

  update public.product_variants v
     set stock = v.stock - r.quantity,
         reserved = greatest(v.reserved - r.quantity, 0)
    from public.inventory_reservations r
   where r.order_id = o.id and r.status = 'active' and v.id = r.variant_id;

  update public.inventory_reservations set status = 'committed'
   where order_id = o.id and status = 'active';

  update public.products pr
     set sold_count = pr.sold_count + s.qty
    from (select product_id, sum(quantity) qty from public.order_items
           where order_id = o.id group by 1) s
   where pr.id = s.product_id;

  if o.user_id is not null then
    select coalesce((value ->> 'earn_rate')::numeric, 0.01) into v_rate
      from public.settings where key = 'loyalty';
    -- Earn on what was actually paid for goods (excluding delivery).
    v_earned := floor((o.subtotal - o.points_used) * coalesce(v_rate, 0.01));
    if v_earned > 0 then
      insert into public.loyalty_ledger (user_id, delta, reason, order_id, note)
      values (o.user_id, v_earned, 'order_earned', o.id, o.number);
    end if;
  end if;

  update public.orders
     set status = 'paid', paid_at = now(), points_earned = coalesce(v_earned, 0)
   where id = o.id;

  if p_payment_id is not null then
    update public.payments set status = 'paid', paid_at = coalesce(paid_at, now())
     where id = p_payment_id;
  end if;

  insert into public.order_events (order_id, status) values (o.id, 'paid');
  return true;
end $$;

-- ---------------------------------------------------------------------------
-- cancel_order: releases reservations and refunds redeemed points.
-- Only valid while unpaid; paid orders go through the refund/return flow.
-- ---------------------------------------------------------------------------
create or replace function public.cancel_order(p_order_id uuid, p_reason text default null)
returns boolean
language plpgsql security definer set search_path = public as $$
declare
  o public.orders;
begin
  select * into o from public.orders where id = p_order_id for update;
  if not found or o.status <> 'pending_payment' then
    return false;
  end if;

  perform 1 from public.product_variants v
    join public.inventory_reservations r on r.variant_id = v.id
   where r.order_id = o.id and r.status = 'active'
   order by v.id
     for update of v;

  update public.product_variants v
     set reserved = greatest(v.reserved - r.quantity, 0)
    from public.inventory_reservations r
   where r.order_id = o.id and r.status = 'active' and v.id = r.variant_id;

  update public.inventory_reservations set status = 'released'
   where order_id = o.id and status = 'active';

  if o.points_used > 0 and o.user_id is not null then
    insert into public.loyalty_ledger (user_id, delta, reason, order_id, note)
    values (o.user_id, o.points_used, 'order_refund', o.id, o.number);
  end if;

  update public.orders set status = 'cancelled', cancelled_at = now() where id = o.id;
  update public.payments set status = 'cancelled' where order_id = o.id and status = 'pending';
  insert into public.order_events (order_id, status, note) values (o.id, 'cancelled', p_reason);
  return true;
end $$;

-- ---------------------------------------------------------------------------
-- release_expired_reservations: run by pg_cron every few minutes.
-- ---------------------------------------------------------------------------
create or replace function public.release_expired_reservations()
returns integer
language plpgsql security definer set search_path = public as $$
declare
  r record;
  n integer := 0;
begin
  for r in
    select distinct ir.order_id
      from public.inventory_reservations ir
      join public.orders o on o.id = ir.order_id
     where ir.status = 'active' and ir.expires_at < now() and o.status = 'pending_payment'
       -- give an in-flight QPay payment a grace period before cancelling
       and not exists (
         select 1 from public.payments p
          where p.order_id = o.id and p.status = 'pending'
            and p.created_at > now() - interval '5 minutes'
       )
  loop
    if public.cancel_order(r.order_id, 'Төлбөрийн хугацаа дууссан') then
      n := n + 1;
    end if;
  end loop;
  return n;
end $$;

-- ---------------------------------------------------------------------------
-- Staff: move an order along its lifecycle (callable by operators directly).
-- ---------------------------------------------------------------------------
create or replace function public.staff_set_order_status(
  p_order_id uuid, p_status public.order_status, p_note text default null
) returns void
language plpgsql security definer set search_path = public as $$
declare
  cur public.order_status;
begin
  if not public.is_staff() then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  select status into cur from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'ORDER_NOT_FOUND' using errcode = 'P0001';
  end if;
  if p_status in ('pending_payment', 'paid') then
    raise exception 'USE_PAYMENT_FLOW' using errcode = 'P0001';
  end if;
  if p_status = 'cancelled' and cur = 'pending_payment' then
    perform public.cancel_order(p_order_id, p_note);
    return;
  end if;
  if not (
    (cur = 'paid' and p_status in ('processing', 'cancelled')) or
    (cur = 'processing' and p_status in ('shipped', 'cancelled')) or
    (cur = 'shipped' and p_status = 'delivered') or
    (cur = 'delivered' and p_status = 'returned')
  ) then
    raise exception 'INVALID_TRANSITION:%->%', cur, p_status using errcode = 'P0001';
  end if;
  update public.orders set status = p_status,
         cancelled_at = case when p_status = 'cancelled' then now() else cancelled_at end
   where id = p_order_id;
  insert into public.order_events (order_id, status, note, created_by)
  values (p_order_id, p_status, p_note, auth.uid());
end $$;

-- ---------------------------------------------------------------------------
-- Reviews: verified purchasers only, one per order item, after delivery.
-- Callable by authenticated users.
-- ---------------------------------------------------------------------------
create or replace function public.submit_review(
  p_order_item_id uuid, p_rating smallint, p_body text, p_images text[] default '{}'
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_item record;
  v_id uuid;
begin
  if auth.uid() is null then
    raise exception 'AUTH_REQUIRED' using errcode = '42501';
  end if;
  select oi.id, oi.product_id, o.user_id, o.status, o.customer_name
    into v_item
    from public.order_items oi join public.orders o on o.id = oi.order_id
   where oi.id = p_order_item_id;
  if not found or v_item.user_id is distinct from auth.uid() then
    raise exception 'NOT_YOUR_ORDER' using errcode = '42501';
  end if;
  if v_item.status <> 'delivered' then
    raise exception 'NOT_DELIVERED' using errcode = 'P0001';
  end if;
  insert into public.reviews (product_id, user_id, order_item_id, author_name, rating, body, images)
  values (v_item.product_id, auth.uid(), p_order_item_id,
          coalesce((select full_name from public.profiles where id = auth.uid()), v_item.customer_name),
          p_rating, nullif(trim(p_body), ''), coalesce(p_images, '{}'))
  returning id into v_id;
  return v_id;
end $$;

-- ---------------------------------------------------------------------------
-- CNC: mark a quoted request paid (from QPay callback)
-- ---------------------------------------------------------------------------
create or replace function public.mark_cnc_paid(p_cnc_id uuid, p_payment_id uuid default null)
returns boolean
language plpgsql security definer set search_path = public as $$
declare
  c public.cnc_requests;
begin
  select * into c from public.cnc_requests where id = p_cnc_id for update;
  if not found or c.status <> 'quoted' then
    return false;
  end if;
  update public.cnc_requests set status = 'paid', paid_at = now() where id = c.id;
  if p_payment_id is not null then
    update public.payments set status = 'paid', paid_at = coalesce(paid_at, now()) where id = p_payment_id;
  end if;
  insert into public.cnc_events (cnc_request_id, status) values (c.id, 'paid');
  return true;
end $$;

create or replace function public.expire_cnc_quotes() returns integer
language plpgsql security definer set search_path = public as $$
declare
  n integer;
begin
  with x as (
    update public.cnc_requests set status = 'quote_expired'
     where status = 'quoted' and quote_valid_until < now()
    returning id
  ), e as (
    insert into public.cnc_events (cnc_request_id, status)
    select id, 'quote_expired'::public.cnc_status from x
    returning 1
  )
  select count(*) into n from e;
  return n;
end $$;

-- ---------------------------------------------------------------------------
-- Grants: lock everything down to service_role, then open what clients need.
-- ---------------------------------------------------------------------------
revoke execute on function public.create_order(jsonb) from public, anon, authenticated;
revoke execute on function public.mark_order_paid(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.cancel_order(uuid, text) from public, anon, authenticated;
revoke execute on function public.release_expired_reservations() from public, anon, authenticated;
revoke execute on function public.mark_cnc_paid(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.expire_cnc_quotes() from public, anon, authenticated;
revoke execute on function public.next_order_number() from public, anon, authenticated;
revoke execute on function public.next_cnc_number() from public, anon, authenticated;

grant execute on function public.create_order(jsonb) to service_role;
grant execute on function public.mark_order_paid(uuid, uuid) to service_role;
grant execute on function public.cancel_order(uuid, text) to service_role;
grant execute on function public.release_expired_reservations() to service_role;
grant execute on function public.mark_cnc_paid(uuid, uuid) to service_role;
grant execute on function public.expire_cnc_quotes() to service_role;
grant execute on function public.next_order_number() to service_role;
grant execute on function public.next_cnc_number() to service_role;

revoke execute on function public.staff_set_order_status(uuid, public.order_status, text) from public, anon;
grant execute on function public.staff_set_order_status(uuid, public.order_status, text) to authenticated;
revoke execute on function public.submit_review(uuid, smallint, text, text[]) from public, anon;
grant execute on function public.submit_review(uuid, smallint, text, text[]) to authenticated;
