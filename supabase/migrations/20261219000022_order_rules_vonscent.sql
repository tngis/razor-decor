-- Order rules aligned with Vonscent (2026-12-21):
--  * cancelling a paid order also takes back the points it earned (never below 0);
--  * paying moves a delivery day that has meanwhile become today/past to tomorrow
--    (an order placed late at night for "tomorrow" and paid after midnight).

create or replace function public.staff_set_order_status(
  p_order_id uuid, p_status public.order_status, p_note text default null
) returns void
language plpgsql security definer set search_path = public as $$
declare
  o public.orders;
  cur public.order_status;
  v_take integer;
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
    -- Vonscent reverse_order_loyalty: points earned on this order go back too,
    -- never below zero (they may already be spent).
    if o.points_earned > 0 and o.user_id is not null then
      select least(o.points_earned, points_balance) into v_take
        from public.profiles where id = o.user_id for update;
      if coalesce(v_take, 0) > 0 then
        insert into public.loyalty_ledger (user_id, delta, reason, order_id, note)
        values (o.user_id, -v_take, 'adjustment', o.id, o.number || ' цуцлагдсан: олгосон оноо буцаав');
      end if;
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
     set status = 'paid', paid_at = now(), points_earned = coalesce(v_earned, 0),
         deliver_on = case when deliver_on is not null then greatest(deliver_on, public.ub_today() + 1) end
   where id = o.id;

  if p_payment_id is not null then
    update public.payments set status = 'paid', paid_at = coalesce(paid_at, now())
     where id = p_payment_id;
  end if;

  insert into public.order_events (order_id, status) values (o.id, 'paid');
  return true;
end $$;
