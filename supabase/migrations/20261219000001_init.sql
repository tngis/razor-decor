-- Razor Decor: initial schema
-- Postgres (Supabase). No ORM: the app talks to these tables via supabase-js,
-- and every money/stock-changing operation goes through a SECURITY DEFINER RPC
-- that runs in one transaction with row locks.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
create type public.user_role as enum ('customer', 'operator', 'super_admin');

create type public.order_status as enum (
  'pending_payment', -- Төлбөр хүлээгдэж буй
  'paid',            -- Төлөгдсөн
  'processing',      -- Бэлтгэж буй
  'shipped',         -- Хүргэлтэнд гарсан
  'delivered',       -- Хүргэгдсэн
  'cancelled',       -- Цуцлагдсан
  'returned'         -- Буцаалт
);

create type public.payment_status as enum ('pending', 'paid', 'expired', 'cancelled', 'failed');

create type public.cnc_status as enum (
  'received',       -- Хүлээн авсан
  'quoting',        -- Үнэ тооцож байна
  'quoted',         -- Санал илгээсэн
  'paid',           -- Төлсөн
  'in_production',  -- Үйлдвэрлэж байна
  'ready',          -- Бэлэн
  'handed_over',    -- Хүлээлгэн өгсөн
  'rejected',       -- Татгалзсан
  'quote_expired'   -- Санал хугацаа дууссан
);

create type public.return_status as enum ('requested', 'approved', 'rejected', 'completed');
create type public.review_status as enum ('published', 'hidden');
create type public.points_reason as enum ('order_earned', 'order_redeemed', 'order_refund', 'review_bonus', 'adjustment');
create type public.reservation_status as enum ('active', 'committed', 'released');
create type public.product_kind as enum ('standard', 'plate');
create type public.request_status as enum ('new', 'contacted', 'closed');

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- Mongolian mobile numbers are 8 digits. Supabase stores auth phones as E.164
-- without "+", e.g. 97699112233, so we keep the last 8 digits everywhere.
create or replace function public.normalize_phone(p text) returns text
language sql immutable as $$
  select right(regexp_replace(coalesce(p, ''), '\D', '', 'g'), 8)
$$;

-- ---------------------------------------------------------------------------
-- Profiles & roles
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  phone text unique,
  full_name text,
  email text,
  role public.user_role not null default 'customer',
  points_balance integer not null default 0 check (points_balance >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

create or replace function public.current_role() returns public.user_role
language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid()
$$;

create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role in ('operator', 'super_admin')
  )
$$;

create or replace function public.is_super_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles where id = auth.uid() and role = 'super_admin'
  )
$$;

-- Customers may edit their own name/email but never their role or points.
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
  end if;
  return new;
end $$;
create trigger profiles_guard before update on public.profiles
  for each row execute function public.guard_profile_update();

-- ---------------------------------------------------------------------------
-- Catalog
-- ---------------------------------------------------------------------------
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  description text,
  image_url text,
  parent_id uuid references public.categories (id) on delete set null,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger categories_updated_at before update on public.categories
  for each row execute function public.set_updated_at();

create table public.products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  category_id uuid references public.categories (id) on delete set null,
  kind public.product_kind not null default 'standard',
  short_description text,
  description_html text,          -- Tiptap output, sanitized server-side
  specs jsonb not null default '[]'::jsonb,           -- [{label, value}]
  customization jsonb,            -- plate config: {mainMax, subMax, logo: bool}
  bundle_note text,               -- e.g. "Нэг иж бүрдэлд 4 ширхэг"
  lead_time_days integer,         -- made-to-order items
  is_returnable boolean not null default true,
  is_active boolean not null default true,
  is_featured boolean not null default false,
  min_price integer not null default 0,   -- maintained by trigger from variants
  rating_avg numeric(3, 2) not null default 0,
  rating_count integer not null default 0,
  sold_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index products_category_idx on public.products (category_id) where is_active;
create index products_featured_idx on public.products (is_featured) where is_active;
create trigger products_updated_at before update on public.products
  for each row execute function public.set_updated_at();

-- Option axes per product (Өнгө / Материал / Хэмжээ) and their values.
create table public.product_options (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  name text not null,                         -- shown label, e.g. "Өнгө"
  type text not null check (type in ('color', 'material', 'size', 'other')),
  position integer not null default 0,
  help_text text,                             -- e.g. size guide
  unique (product_id, name)
);

create table public.product_option_values (
  id uuid primary key default gen_random_uuid(),
  option_id uuid not null references public.product_options (id) on delete cascade,
  value text not null,
  swatch text,                                -- css color/gradient for color options
  position integer not null default 0,
  unique (option_id, value)
);

-- A sellable SKU. `options` maps option name -> value, e.g.
-- {"Өнгө": "Хар", "Материал": "Ган", "Хэмжээ": "R15"}.
create table public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  sku text not null unique,
  options jsonb not null default '{}'::jsonb,
  price integer not null check (price >= 0),           -- ₮, whole tugrik
  compare_at_price integer check (compare_at_price is null or compare_at_price >= 0),
  stock integer not null default 0 check (stock >= 0),
  reserved integer not null default 0 check (reserved >= 0),
  image_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint reserved_le_stock check (reserved <= stock)
);
create index product_variants_product_idx on public.product_variants (product_id);
create trigger product_variants_updated_at before update on public.product_variants
  for each row execute function public.set_updated_at();

create table public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  url text not null,
  alt text,
  color_value text,           -- show this image when that color is selected
  position integer not null default 0
);
create index product_images_product_idx on public.product_images (product_id, position);

create table public.tags (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null
);
create table public.product_tags (
  product_id uuid not null references public.products (id) on delete cascade,
  tag_id uuid not null references public.tags (id) on delete cascade,
  primary key (product_id, tag_id)
);

create or replace function public.refresh_product_min_price() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  pid uuid := coalesce(new.product_id, old.product_id);
begin
  update public.products p
     set min_price = coalesce((
       select min(price) from public.product_variants v
        where v.product_id = pid and v.is_active
     ), 0)
   where p.id = pid;
  return null;
end $$;
create trigger product_variants_min_price
  after insert or update of price, is_active or delete on public.product_variants
  for each row execute function public.refresh_product_min_price();

-- ---------------------------------------------------------------------------
-- Settings & feature flags
-- ---------------------------------------------------------------------------
create table public.settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

insert into public.settings (key, value) values
  ('loyalty', '{"earn_rate": 0.01, "point_value": 1}'),
  ('delivery_methods', '[
     {"code": "ub_standard", "label": "Улаанбаатар хот дотор", "fee": 5000, "eta": "1–2 хоног"},
     {"code": "pickup", "label": "Үйлдвэрээс очиж авах", "fee": 0, "eta": "Бэлэн болмогц"},
     {"code": "countryside", "label": "Орон нутаг (унаанд тавих)", "fee": 10000, "eta": "2–4 хоног"}
   ]'),
  ('reservation', '{"ttl_minutes": 30}'),
  ('store', '{"name": "Razor Decor", "phone": "", "email": "", "address": "", "hours": ""}');

create table public.feature_flags (
  key text primary key,
  enabled boolean not null default false,
  description text,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id)
);
create trigger feature_flags_updated_at before update on public.feature_flags
  for each row execute function public.set_updated_at();

insert into public.feature_flags (key, enabled, description) values
  ('cnc_orders', true, 'CNC зүсвэрийн захиалга (/cnc)'),
  ('plate_customizer', true, 'Дугаарын хавтангийн тохиргоо, preview'),
  ('loyalty_points', true, 'Урамшууллын оноо цуглуулах, ашиглах'),
  ('reviews', true, 'Үнэлгээ, сэтгэгдэл'),
  ('crisp_chat', false, 'Crisp онлайн чат'),
  ('hero_3d', false, '3D декант загвар нүүр хуудсанд');

-- ---------------------------------------------------------------------------
-- Customers
-- ---------------------------------------------------------------------------
create table public.addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  label text,
  recipient_name text not null,
  phone text not null,
  province text not null,     -- Аймаг / дүүрэг
  district text not null,     -- Сум / хороо
  detail text not null,       -- Байр, орц, тоот
  note text,
  is_default boolean not null default false,
  created_at timestamptz not null default now()
);
create index addresses_user_idx on public.addresses (user_id);
create unique index addresses_one_default on public.addresses (user_id) where is_default;

-- ---------------------------------------------------------------------------
-- Orders
-- ---------------------------------------------------------------------------
create sequence public.order_number_seq;

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  number text not null unique,
  user_id uuid references auth.users (id) on delete set null,
  customer_name text not null,
  phone text not null,
  email text,
  shipping_address jsonb not null,
  delivery_method text not null,
  delivery_fee integer not null default 0,
  subtotal integer not null,
  points_used integer not null default 0,
  total integer not null check (total >= 0),
  points_earned integer not null default 0,
  status public.order_status not null default 'pending_payment',
  note text,
  paid_at timestamptz,
  cancelled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index orders_user_idx on public.orders (user_id, created_at desc);
create index orders_phone_idx on public.orders (phone);
create index orders_status_idx on public.orders (status, created_at desc);
create trigger orders_updated_at before update on public.orders
  for each row execute function public.set_updated_at();

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  product_id uuid references public.products (id) on delete set null,
  variant_id uuid references public.product_variants (id) on delete set null,
  product_name text not null,
  variant_label text,
  sku text,
  image_url text,
  unit_price integer not null,
  quantity integer not null check (quantity > 0),
  line_total integer not null,
  customization jsonb   -- plate: {mainText, subText, logoPath, logoLayout}
);
create index order_items_order_idx on public.order_items (order_id);

create table public.order_events (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.orders (id) on delete cascade,
  status public.order_status not null,
  note text,
  created_by uuid references auth.users (id),
  created_at timestamptz not null default now()
);
create index order_events_order_idx on public.order_events (order_id, created_at);

create table public.inventory_reservations (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  variant_id uuid not null references public.product_variants (id) on delete cascade,
  quantity integer not null check (quantity > 0),
  status public.reservation_status not null default 'active',
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index inventory_reservations_active_idx
  on public.inventory_reservations (expires_at) where status = 'active';

-- ---------------------------------------------------------------------------
-- CNC cutting requests
-- ---------------------------------------------------------------------------
create sequence public.cnc_number_seq;

create table public.cnc_requests (
  id uuid primary key default gen_random_uuid(),
  number text not null unique,
  user_id uuid references auth.users (id) on delete set null,
  customer_name text not null,
  phone text not null,
  material text not null,
  thickness_mm numeric(6, 2),
  width_mm integer,
  height_mm integer,
  quantity integer not null default 1 check (quantity > 0),
  needed_by date,
  description text,
  files jsonb not null default '[]'::jsonb,   -- [{path, name, size, type}]
  status public.cnc_status not null default 'received',
  quote_amount integer,
  quote_lead_days integer,
  quote_valid_until timestamptz,
  quote_note text,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index cnc_requests_user_idx on public.cnc_requests (user_id, created_at desc);
create index cnc_requests_phone_idx on public.cnc_requests (phone);
create trigger cnc_requests_updated_at before update on public.cnc_requests
  for each row execute function public.set_updated_at();

create table public.cnc_events (
  id bigint generated always as identity primary key,
  cnc_request_id uuid not null references public.cnc_requests (id) on delete cascade,
  status public.cnc_status not null,
  note text,
  created_by uuid references auth.users (id),
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Payments (QPay)
-- ---------------------------------------------------------------------------
create table public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid references public.orders (id) on delete cascade,
  cnc_request_id uuid references public.cnc_requests (id) on delete cascade,
  provider text not null default 'qpay',
  sender_invoice_no text not null unique,
  invoice_id text unique,
  amount integer not null check (amount > 0),
  status public.payment_status not null default 'pending',
  qr_text text,
  qr_image text,
  deeplinks jsonb not null default '[]'::jsonb,
  provider_payment_id text,
  raw jsonb,
  expires_at timestamptz,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint payment_target check (num_nonnulls(order_id, cnc_request_id) = 1)
);
create index payments_order_idx on public.payments (order_id);
create index payments_pending_idx on public.payments (created_at) where status = 'pending';
create trigger payments_updated_at before update on public.payments
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Loyalty
-- ---------------------------------------------------------------------------
create table public.loyalty_ledger (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  delta integer not null check (delta <> 0),
  reason public.points_reason not null,
  order_id uuid references public.orders (id) on delete set null,
  note text,
  created_at timestamptz not null default now()
);
create index loyalty_ledger_user_idx on public.loyalty_ledger (user_id, created_at desc);

create or replace function public.apply_loyalty_delta() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.profiles
     set points_balance = points_balance + new.delta
   where id = new.user_id;
  return new;
end $$;
create trigger loyalty_ledger_apply after insert on public.loyalty_ledger
  for each row execute function public.apply_loyalty_delta();

-- ---------------------------------------------------------------------------
-- Reviews, returns, inbound requests
-- ---------------------------------------------------------------------------
create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  order_item_id uuid not null unique references public.order_items (id) on delete cascade,
  author_name text not null,
  rating smallint not null check (rating between 1 and 5),
  body text,
  images text[] not null default '{}',
  status public.review_status not null default 'published',
  created_at timestamptz not null default now()
);
create index reviews_product_idx on public.reviews (product_id, created_at desc) where status = 'published';

create or replace function public.refresh_product_rating() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  pid uuid := coalesce(new.product_id, old.product_id);
begin
  update public.products p
     set rating_avg = coalesce((select round(avg(rating)::numeric, 2) from public.reviews r
                                 where r.product_id = pid and r.status = 'published'), 0),
         rating_count = (select count(*) from public.reviews r
                          where r.product_id = pid and r.status = 'published')
   where p.id = pid;
  return null;
end $$;
create trigger reviews_rating after insert or update or delete on public.reviews
  for each row execute function public.refresh_product_rating();

create table public.return_requests (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  user_id uuid references auth.users (id) on delete set null,
  item_ids uuid[] not null,
  reason text not null,
  images text[] not null default '{}',
  status public.return_status not null default 'requested',
  admin_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger return_requests_updated_at before update on public.return_requests
  for each row execute function public.set_updated_at();

-- Захиалгат ба бөөний хүсэлт (future B2B)
create table public.custom_requests (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('custom_size', 'wholesale')),
  name text not null,
  organization text,
  phone text not null,
  description text not null,
  files jsonb not null default '[]'::jsonb,
  status public.request_status not null default 'new',
  created_at timestamptz not null default now()
);

-- Санал хүсэлт
create table public.feedback (
  id uuid primary key default gen_random_uuid(),
  name text,
  phone text,
  message text not null,
  status public.request_status not null default 'new',
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Marketing content
-- ---------------------------------------------------------------------------
create table public.hero_slides (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  subtitle text,
  image_url text,
  cta_label text,
  cta_href text,
  position integer not null default 0,
  is_active boolean not null default true,
  starts_at timestamptz,
  ends_at timestamptz
);

-- ---------------------------------------------------------------------------
-- Phone verification for guests (OTP via WeSend). Service role only.
-- ---------------------------------------------------------------------------
create table public.phone_verifications (
  id uuid primary key default gen_random_uuid(),
  phone text not null,
  purpose text not null check (purpose in ('guest_checkout', 'cnc', 'track')),
  code_hash text not null,
  attempts integer not null default 0,
  expires_at timestamptz not null,
  verified_at timestamptz,
  created_at timestamptz not null default now()
);
create index phone_verifications_phone_idx on public.phone_verifications (phone, created_at desc);
