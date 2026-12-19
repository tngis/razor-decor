-- Razor Decor: in-site notifications (header bell + /account/notifications).
--
-- * notifications: one row per user per event. Customers read their own rows (RLS) and can only
--   flip read_at through mark_notifications_read(); there is no insert/update/delete policy, so
--   transactional rows are written server-side with the service role (src/features/notifications/server.ts).
-- * announcements: staff-composed in-site announcements (history). Sending fans out one
--   notifications row per recipient inside admin_send_announcement(), a SECURITY DEFINER function
--   that refuses anyone who is not super_admin. Fan-out (vs. merging announcements at read time)
--   keeps read state, unread counts and pagination on a single table and a single index.
-- * Feature flag `notifications` hides the UI and stops new transactional rows when off.

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
create table if not exists public.announcements (
  id uuid primary key,
  title text not null check (char_length(title) between 1 and 120),
  body text check (body is null or char_length(body) <= 1000),
  href text check (href is null or (char_length(href) <= 500 and (href ~ '^/[^/\\]' or href = '/' or href ~ '^https://'))),
  segment jsonb not null,
  recipient_count integer not null default 0,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists announcements_created_idx on public.announcements (created_at desc);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  type text not null check (type in ('order', 'cnc', 'return', 'announcement', 'system')),
  title text not null check (char_length(title) between 1 and 200),
  body text check (body is null or char_length(body) <= 2000),
  href text check (href is null or (char_length(href) <= 500 and (href ~ '^/[^/\\]' or href = '/' or href ~ '^https://'))),
  data jsonb not null default '{}'::jsonb,
  announcement_id uuid references public.announcements (id) on delete cascade,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists notifications_user_created_idx on public.notifications (user_id, created_at desc, id desc);
create index if not exists notifications_user_unread_idx on public.notifications (user_id) where read_at is null;
create index if not exists notifications_announcement_idx on public.notifications (announcement_id) where announcement_id is not null;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.notifications enable row level security;
alter table public.announcements enable row level security;

drop policy if exists notifications_select_own on public.notifications;
create policy notifications_select_own on public.notifications
  for select using (user_id = auth.uid());

drop policy if exists announcements_staff_read on public.announcements;
create policy announcements_staff_read on public.announcements
  for select using (public.is_staff());

revoke all on public.notifications from anon, authenticated;
revoke all on public.announcements from anon, authenticated;
grant select on public.notifications to authenticated;
grant select on public.announcements to authenticated;
grant all on public.notifications to service_role;
grant all on public.announcements to service_role;

-- ---------------------------------------------------------------------------
-- Mark read: only the caller's own rows, only read_at. p_ids null = all.
-- ---------------------------------------------------------------------------
create or replace function public.mark_notifications_read(p_ids uuid[] default null)
returns integer
language plpgsql security definer set search_path = public as $$
declare
  v_count integer;
begin
  if auth.uid() is null then
    raise exception 'UNAUTHORIZED' using errcode = '42501';
  end if;
  if p_ids is not null and cardinality(p_ids) > 200 then
    raise exception 'TOO_MANY_IDS' using errcode = 'P0001';
  end if;
  update public.notifications
     set read_at = now()
   where user_id = auth.uid()
     and read_at is null
     and (p_ids is null or id = any (p_ids));
  get diagnostics v_count = row_count;
  return v_count;
end $$;

revoke execute on function public.mark_notifications_read(uuid[]) from public, anon;
grant execute on function public.mark_notifications_read(uuid[]) to authenticated;

-- ---------------------------------------------------------------------------
-- Announcement audience: customer accounts, optionally only those with a paid order in the
-- last N days (matched by user_id or phone). Customers who opted out of marketing are skipped.
-- ---------------------------------------------------------------------------
create or replace function public.announcement_audience(p_segment text, p_days integer)
returns table (user_id uuid)
language sql stable security definer set search_path = public as $$
  select pr.id
    from public.profiles pr
   where pr.role = 'customer'
     and not coalesce(pr.marketing_opt_out, false)
     and (
       p_segment = 'all'
       or (p_segment = 'recent' and exists (
         select 1 from public.orders o
          where o.paid_at is not null
            and o.paid_at >= now() - make_interval(days => greatest(1, least(coalesce(p_days, 30), 3650)))
            and (o.user_id = pr.id or (pr.phone is not null and o.phone = public.normalize_phone(pr.phone)))
       ))
     )
$$;
-- Internal helper: callable only from the definer functions below.
revoke execute on function public.announcement_audience(text, integer) from public, anon, authenticated;

create or replace function public.admin_announcement_preview(p_segment text, p_days integer default 30)
returns integer
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_super_admin() then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  if p_segment not in ('all', 'recent') then
    raise exception 'INVALID_SEGMENT' using errcode = 'P0001';
  end if;
  return (select count(*)::integer from public.announcement_audience(p_segment, p_days));
end $$;

revoke execute on function public.admin_announcement_preview(text, integer) from public, anon;
grant execute on function public.admin_announcement_preview(text, integer) to authenticated;

-- p_id is generated by the composer: a double submit fails on the primary key instead of sending twice.
create or replace function public.admin_send_announcement(
  p_id uuid,
  p_title text,
  p_body text,
  p_href text,
  p_segment text,
  p_days integer default 30
)
returns integer
language plpgsql security definer set search_path = public as $$
declare
  v_count integer;
  v_segment jsonb;
begin
  if not public.is_super_admin() then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  if p_segment not in ('all', 'recent') then
    raise exception 'INVALID_SEGMENT' using errcode = 'P0001';
  end if;
  v_segment := case when p_segment = 'recent'
    then jsonb_build_object('type', 'recent', 'days', greatest(1, least(coalesce(p_days, 30), 3650)))
    else jsonb_build_object('type', 'all') end;

  insert into public.announcements (id, title, body, href, segment, created_by)
  values (p_id, btrim(p_title), nullif(btrim(coalesce(p_body, '')), ''), nullif(btrim(coalesce(p_href, '')), ''), v_segment, auth.uid());

  insert into public.notifications (user_id, type, title, body, href, announcement_id)
  select a.user_id, 'announcement', btrim(p_title), nullif(btrim(coalesce(p_body, '')), ''), nullif(btrim(coalesce(p_href, '')), ''), p_id
    from public.announcement_audience(p_segment, p_days) a;
  get diagnostics v_count = row_count;

  update public.announcements set recipient_count = v_count where id = p_id;
  return v_count;
end $$;

revoke execute on function public.admin_send_announcement(uuid, text, text, text, text, integer) from public, anon;
grant execute on function public.admin_send_announcement(uuid, text, text, text, text, integer) to authenticated;

-- ---------------------------------------------------------------------------
-- Feature flag
-- ---------------------------------------------------------------------------
insert into public.feature_flags (key, enabled, description)
values ('notifications', true, 'Сайт доторх мэдэгдэл (толгойн хонх, /account/notifications)')
on conflict (key) do nothing;
