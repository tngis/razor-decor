-- Customer profile: personal info, avatar, car info, account deletion requests.
--
-- * Expand-only: every new profiles column is nullable (or defaulted) so existing rows and code keep working.
-- * profiles keeps its existing "profiles: update own" RLS; guard_profile_update is extended (not relaxed):
--   customers still cannot change role / points_balance / phone, and additionally
--   - avatar_url must point into their own folder of the public `avatars` bucket,
--   - deletion_requested_at is stamped with now() by the database (cannot be back-dated).
-- * avatars bucket: public read, writes only inside "<auth.uid()>/..." (per-user folder).
-- * feature flag `profile_extended` gates the new profile page.

-- ---------------------------------------------------------------------------
-- Columns
-- ---------------------------------------------------------------------------
alter table public.profiles add column if not exists avatar_url text;
alter table public.profiles add column if not exists birthday date;
alter table public.profiles add column if not exists gender text;
alter table public.profiles add column if not exists car_make text;
alter table public.profiles add column if not exists car_model text;
alter table public.profiles add column if not exists car_plate text;
alter table public.profiles add column if not exists deletion_requested_at timestamptz;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'profiles_gender_check') then
    alter table public.profiles add constraint profiles_gender_check
      check (gender is null or gender in ('male', 'female', 'other'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'profiles_birthday_check') then
    alter table public.profiles add constraint profiles_birthday_check
      check (birthday is null or birthday >= date '1900-01-01');
  end if;
  if not exists (select 1 from pg_constraint where conname = 'profiles_text_lengths_check') then
    alter table public.profiles add constraint profiles_text_lengths_check check (
      (full_name is null or char_length(full_name) <= 120)
      and (email is null or char_length(email) <= 254)
      and (avatar_url is null or char_length(avatar_url) <= 1000)
      and (car_make is null or char_length(car_make) <= 60)
      and (car_model is null or char_length(car_model) <= 60)
      and (car_plate is null or char_length(car_plate) <= 20)
    ) not valid;
  end if;
end $$;

-- Admin customers page: pending deletion requests.
create index if not exists profiles_deletion_requested_idx
  on public.profiles (deletion_requested_at desc) where deletion_requested_at is not null;

-- ---------------------------------------------------------------------------
-- Guard (same guarantees as 000001, plus avatar/deletion rules)
-- ---------------------------------------------------------------------------
create or replace function public.guard_profile_update() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_super_admin() then
    if new.role is distinct from old.role then
      raise exception 'role can only be changed by a super_admin';
    end if;
    if new.points_balance is distinct from old.points_balance then
      raise exception 'points_balance is managed by the loyalty ledger';
    end if;
    if new.phone is distinct from old.phone then
      raise exception 'phone is managed by auth';
    end if;
    if new.avatar_url is distinct from old.avatar_url and new.avatar_url is not null
       and position('/storage/v1/object/public/avatars/' || old.id::text || '/' in new.avatar_url) = 0 then
      raise exception 'avatar_url must point to the owner''s avatars folder';
    end if;
    if new.deletion_requested_at is distinct from old.deletion_requested_at and new.deletion_requested_at is not null then
      new.deletion_requested_at := coalesce(old.deletion_requested_at, now());
    end if;
  end if;
  return new;
end $$;

-- ---------------------------------------------------------------------------
-- Storage: avatars (public, 2MB, images only, per-user folder)
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

drop policy if exists "avatars: public read" on storage.objects;
create policy "avatars: public read" on storage.objects
  for select using (bucket_id = 'avatars');

drop policy if exists "avatars: owner insert" on storage.objects;
create policy "avatars: owner insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "avatars: owner update" on storage.objects;
create policy "avatars: owner update" on storage.objects
  for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "avatars: owner delete" on storage.objects;
create policy "avatars: owner delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "avatars: staff manage" on storage.objects;
create policy "avatars: staff manage" on storage.objects
  for all using (bucket_id = 'avatars' and public.is_staff())
  with check (bucket_id = 'avatars' and public.is_staff());

-- ---------------------------------------------------------------------------
-- Feature flag
-- ---------------------------------------------------------------------------
insert into public.feature_flags (key, enabled, description)
values ('profile_extended', true, 'Хэрэглэгчийн дэлгэрэнгүй профайл: зураг, төрсөн өдөр, машины мэдээлэл, бүртгэл устгах хүсэлт')
on conflict (key) do nothing;
