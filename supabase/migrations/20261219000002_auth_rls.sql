-- Auth hooks into profiles, and row level security for every table.

-- ---------------------------------------------------------------------------
-- New auth user -> profile; link earlier guest orders / CNC requests by phone
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  p text := nullif(public.normalize_phone(new.phone), '');
begin
  insert into public.profiles (id, phone, full_name)
  values (new.id, p, nullif(new.raw_user_meta_data ->> 'full_name', ''))
  on conflict (id) do nothing;

  if p is not null then
    update public.orders set user_id = new.id where user_id is null and phone = p;
    update public.cnc_requests set user_id = new.id where user_id is null and phone = p;
  end if;
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.product_options enable row level security;
alter table public.product_option_values enable row level security;
alter table public.product_variants enable row level security;
alter table public.product_images enable row level security;
alter table public.tags enable row level security;
alter table public.product_tags enable row level security;
alter table public.settings enable row level security;
alter table public.feature_flags enable row level security;
alter table public.addresses enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.order_events enable row level security;
alter table public.inventory_reservations enable row level security;
alter table public.cnc_requests enable row level security;
alter table public.cnc_events enable row level security;
alter table public.payments enable row level security;
alter table public.loyalty_ledger enable row level security;
alter table public.reviews enable row level security;
alter table public.return_requests enable row level security;
alter table public.custom_requests enable row level security;
alter table public.feedback enable row level security;
alter table public.hero_slides enable row level security;
alter table public.phone_verifications enable row level security;

-- Profiles
create policy "profiles: read own" on public.profiles
  for select using (id = auth.uid() or public.is_staff());
create policy "profiles: update own" on public.profiles
  for update using (id = auth.uid() or public.is_super_admin())
  with check (id = auth.uid() or public.is_super_admin());

-- Public catalog: anyone reads active rows, staff manage everything
create policy "categories: public read" on public.categories
  for select using (is_active or public.is_staff());
create policy "categories: staff write" on public.categories
  for all using (public.is_staff()) with check (public.is_staff());

create policy "products: public read" on public.products
  for select using (is_active or public.is_staff());
create policy "products: staff write" on public.products
  for all using (public.is_staff()) with check (public.is_staff());

create policy "product_options: public read" on public.product_options
  for select using (true);
create policy "product_options: staff write" on public.product_options
  for all using (public.is_staff()) with check (public.is_staff());

create policy "product_option_values: public read" on public.product_option_values
  for select using (true);
create policy "product_option_values: staff write" on public.product_option_values
  for all using (public.is_staff()) with check (public.is_staff());

create policy "product_variants: public read" on public.product_variants
  for select using (is_active or public.is_staff());
create policy "product_variants: staff write" on public.product_variants
  for all using (public.is_staff()) with check (public.is_staff());

create policy "product_images: public read" on public.product_images
  for select using (true);
create policy "product_images: staff write" on public.product_images
  for all using (public.is_staff()) with check (public.is_staff());

create policy "tags: public read" on public.tags for select using (true);
create policy "tags: staff write" on public.tags
  for all using (public.is_staff()) with check (public.is_staff());
create policy "product_tags: public read" on public.product_tags for select using (true);
create policy "product_tags: staff write" on public.product_tags
  for all using (public.is_staff()) with check (public.is_staff());

create policy "hero_slides: public read" on public.hero_slides
  for select using (
    (is_active and (starts_at is null or starts_at <= now()) and (ends_at is null or ends_at > now()))
    or public.is_staff()
  );
create policy "hero_slides: staff write" on public.hero_slides
  for all using (public.is_staff()) with check (public.is_staff());

-- Settings / flags: public read, only super_admin writes
create policy "settings: public read" on public.settings for select using (true);
create policy "settings: super_admin write" on public.settings
  for all using (public.is_super_admin()) with check (public.is_super_admin());
create policy "feature_flags: public read" on public.feature_flags for select using (true);
create policy "feature_flags: super_admin write" on public.feature_flags
  for all using (public.is_super_admin()) with check (public.is_super_admin());

-- Addresses: owner only
create policy "addresses: owner" on public.addresses
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Orders: owner reads; staff reads/updates. Creation goes through create_order() via service role.
create policy "orders: owner read" on public.orders
  for select using (user_id = auth.uid() or public.is_staff());
create policy "orders: staff update" on public.orders
  for update using (public.is_staff()) with check (public.is_staff());

create policy "order_items: owner read" on public.order_items
  for select using (
    public.is_staff() or exists (
      select 1 from public.orders o where o.id = order_id and o.user_id = auth.uid()
    )
  );
create policy "order_events: owner read" on public.order_events
  for select using (
    public.is_staff() or exists (
      select 1 from public.orders o where o.id = order_id and o.user_id = auth.uid()
    )
  );
create policy "order_events: staff insert" on public.order_events
  for insert with check (public.is_staff());

create policy "inventory_reservations: staff read" on public.inventory_reservations
  for select using (public.is_staff());

-- CNC
create policy "cnc_requests: owner read" on public.cnc_requests
  for select using (user_id = auth.uid() or public.is_staff());
create policy "cnc_requests: staff update" on public.cnc_requests
  for update using (public.is_staff()) with check (public.is_staff());
create policy "cnc_events: owner read" on public.cnc_events
  for select using (
    public.is_staff() or exists (
      select 1 from public.cnc_requests c where c.id = cnc_request_id and c.user_id = auth.uid()
    )
  );
create policy "cnc_events: staff insert" on public.cnc_events
  for insert with check (public.is_staff());

-- Payments: staff only (customers see order.status)
create policy "payments: staff read" on public.payments
  for select using (public.is_staff());

-- Loyalty: owner reads own history; staff reads all
create policy "loyalty_ledger: owner read" on public.loyalty_ledger
  for select using (user_id = auth.uid() or public.is_staff());

-- Reviews: published are public; creation via submit_review() RPC
create policy "reviews: public read" on public.reviews
  for select using (status = 'published' or user_id = auth.uid() or public.is_staff());
create policy "reviews: staff moderate" on public.reviews
  for update using (public.is_staff()) with check (public.is_staff());

-- Returns: owner reads/creates for own orders; staff manages
create policy "return_requests: owner read" on public.return_requests
  for select using (user_id = auth.uid() or public.is_staff());
create policy "return_requests: owner create" on public.return_requests
  for insert with check (
    user_id = auth.uid() and exists (
      select 1 from public.orders o
       where o.id = order_id and o.user_id = auth.uid() and o.status = 'delivered'
    )
  );
create policy "return_requests: staff update" on public.return_requests
  for update using (public.is_staff()) with check (public.is_staff());

-- Inbound forms are inserted by route handlers (service role, rate-limited); staff read.
create policy "custom_requests: staff" on public.custom_requests
  for all using (public.is_staff()) with check (public.is_staff());
create policy "feedback: staff" on public.feedback
  for all using (public.is_staff()) with check (public.is_staff());

-- phone_verifications: no policies => only service role can touch it.

-- ---------------------------------------------------------------------------
-- Storage buckets
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit)
values
  ('product-images', 'product-images', true, 10485760),
  ('customer-uploads', 'customer-uploads', false, 20971520)
on conflict (id) do nothing;

create policy "product-images: public read" on storage.objects
  for select using (bucket_id = 'product-images');
create policy "product-images: staff write" on storage.objects
  for all using (bucket_id = 'product-images' and public.is_staff())
  with check (bucket_id = 'product-images' and public.is_staff());

-- customer-uploads (CNC drawings, plate logos, review photos) are written
-- through signed upload URLs issued by the server; staff can read them.
create policy "customer-uploads: staff read" on storage.objects
  for select using (bucket_id = 'customer-uploads' and public.is_staff());
