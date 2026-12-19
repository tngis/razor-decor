-- Admin inventory: audited, concurrency-safe stock adjustments.
--
-- Stock is otherwise only changed by mark_order_paid() (reserved -> sold).
-- Manual changes from /admin/inventory go through admin_adjust_stock(), which
-- locks the variant row (same lock create_order / mark_order_paid / cancel_order
-- take), never lets stock drop below `reserved`, and writes an audit row.

-- ---------------------------------------------------------------------------
-- Audit trail
-- ---------------------------------------------------------------------------
create table if not exists public.inventory_adjustments (
  id bigint generated always as identity primary key,
  variant_id uuid not null references public.product_variants (id) on delete cascade,
  delta integer not null,
  stock_before integer not null,
  stock_after integer not null check (stock_after >= 0),
  note text not null check (length(btrim(note)) between 1 and 500),
  -- profiles(id) (= auth.users id) so PostgREST can embed the staff name.
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists inventory_adjustments_variant_idx
  on public.inventory_adjustments (variant_id, created_at desc);
create index if not exists inventory_adjustments_created_idx
  on public.inventory_adjustments (created_at desc);

alter table public.inventory_adjustments enable row level security;

-- Staff read only. No insert/update/delete policies: rows are written only by
-- admin_adjust_stock() (security definer) and are append-only.
drop policy if exists "inventory_adjustments: staff read" on public.inventory_adjustments;
create policy "inventory_adjustments: staff read" on public.inventory_adjustments
  for select using (public.is_staff());

revoke all on public.inventory_adjustments from anon;
grant select on public.inventory_adjustments to authenticated;

-- ---------------------------------------------------------------------------
-- admin_adjust_stock
--   p_mode 'set'   -> stock := p_value
--   p_mode 'delta' -> stock := stock + p_value
--   p_expected_stock (optional, for 'set'): the stock the operator was looking
--   at. If a sale committed in the meantime the call fails with STOCK_CHANGED
--   instead of silently overwriting it.
-- Callable by authenticated users; staff check inside.
-- ---------------------------------------------------------------------------
create or replace function public.admin_adjust_stock(
  p_variant_id uuid,
  p_mode text,
  p_value integer,
  p_note text,
  p_expected_stock integer default null
) returns table (stock_after integer, reserved integer, delta integer)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare
  v public.product_variants;
  v_new integer;
  v_note text := btrim(coalesce(p_note, ''));
begin
  if not public.is_staff() then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  if p_mode not in ('set', 'delta') or p_value is null then
    raise exception 'INVALID_INPUT' using errcode = 'P0001';
  end if;
  if length(v_note) = 0 or length(v_note) > 500 then
    raise exception 'NOTE_REQUIRED' using errcode = 'P0001';
  end if;

  select * into v from public.product_variants where id = p_variant_id for update;
  if not found then
    raise exception 'VARIANT_NOT_FOUND' using errcode = 'P0001';
  end if;

  if p_mode = 'set' and p_expected_stock is not null and p_expected_stock <> v.stock then
    raise exception 'STOCK_CHANGED:%', v.stock using errcode = 'P0001';
  end if;

  v_new := case when p_mode = 'set' then p_value else v.stock + p_value end;

  if v_new < 0 then
    raise exception 'NEGATIVE_STOCK' using errcode = 'P0001';
  end if;
  if v_new < v.reserved then
    raise exception 'BELOW_RESERVED:%', v.reserved using errcode = 'P0001';
  end if;
  if v_new = v.stock then
    raise exception 'NO_CHANGE' using errcode = 'P0001';
  end if;

  update public.product_variants set stock = v_new where id = v.id;

  insert into public.inventory_adjustments (variant_id, delta, stock_before, stock_after, note, created_by)
  values (v.id, v_new - v.stock, v.stock, v_new, v_note, auth.uid());

  return query select v_new, v.reserved, v_new - v.stock;
end $$;

revoke execute on function public.admin_adjust_stock(uuid, text, integer, text, integer) from public, anon;
grant execute on function public.admin_adjust_stock(uuid, text, integer, text, integer) to authenticated, service_role;
