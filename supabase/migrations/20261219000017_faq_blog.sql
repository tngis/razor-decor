-- Razor Decor: admin-managed FAQ and blog.
--
-- * faq_items: questions shown on /help#faq, grouped by `category`, ordered by `position`.
--   Seeded with the entries that were hardcoded in src/app/(shop)/help/page.tsx so the page
--   looks the same after this migration. answer_html is sanitized on save and on render.
-- * blog_posts: /blog articles. Public can read only published posts whose published_at has
--   passed (scheduled posts stay hidden until then). Staff read/write everything.
-- * feature flag `blog` gates the storefront /blog pages and the footer link.
--
-- RLS: public read as above, staff (operator/super_admin) write. Server actions also check the
-- role before writing.

-- ---------------------------------------------------------------------------
-- FAQ
-- ---------------------------------------------------------------------------
create table if not exists public.faq_items (
  id uuid primary key default gen_random_uuid(),
  question text not null check (char_length(question) between 1 and 300),
  answer_html text not null default '',
  category text not null default 'Ерөнхий' check (char_length(category) between 1 and 60),
  position integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists faq_items_updated_at on public.faq_items;
create trigger faq_items_updated_at before update on public.faq_items
  for each row execute function public.set_updated_at();

create index if not exists faq_items_position_idx on public.faq_items (position);

alter table public.faq_items enable row level security;

drop policy if exists "faq_items: public read active" on public.faq_items;
create policy "faq_items: public read active" on public.faq_items
  for select using (is_active or public.is_staff());
drop policy if exists "faq_items: staff write" on public.faq_items;
create policy "faq_items: staff write" on public.faq_items
  for all using (public.is_staff()) with check (public.is_staff());

grant select on public.faq_items to anon, authenticated;
grant insert, update, delete on public.faq_items to authenticated;

-- Seed only into an empty table so re-running never duplicates or overwrites staff edits.
insert into public.faq_items (question, answer_html, category, position)
select v.question, v.answer_html, 'Ерөнхий', v.position
from (values
  (0, 'Захиалга хэд хоногт ирэх вэ?',
      '<p>Улаанбаатар хот дотор бэлэн бараа 1–2 хоногт хүргэгдэнэ. Захиалгаар хийх бараа (дугаарын хавтан г.м.) барааны хуудсанд заасан хугацаанд бэлэн болно.</p>'),
  (1, 'Бүртгэлгүй захиалж болох уу?',
      '<p>Болно. Утасны дугаараа SMS кодоор баталгаажуулаад захиална. Дараа нь ижил дугаараар бүртгүүлбэл захиалга тань бүртгэлд холбогдоно.</p>'),
  (2, 'Ямар төлбөрийн арга байдаг вэ?',
      '<p>QPay болон банкны апп-аар төлнө.</p>'),
  (3, 'Урамшууллын оноо хэрхэн ажилладаг вэ?',
      '<p>Төлөгдсөн захиалгын барааны дүнгийн 1%-ийг оноогоор авна. 1 оноо = 1₮ бөгөөд дараагийн захиалгадаа хасуулна.</p>'),
  (4, 'Захиалгаа хэрхэн хянах вэ?',
      '<p>Нэвтэрсэн бол “Миний захиалгууд”-аас, бүртгэлгүй бол “Захиалга шалгах” хэсэгт утас, захиалгын дугаараа оруулна.</p>')
) as v(position, question, answer_html)
where not exists (select 1 from public.faq_items);

-- ---------------------------------------------------------------------------
-- Blog
-- ---------------------------------------------------------------------------
create table if not exists public.blog_posts (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 100),
  title text not null check (char_length(title) between 1 and 200),
  excerpt text check (excerpt is null or char_length(excerpt) <= 500),
  cover_url text,
  body_html text not null default '',
  status text not null default 'draft' check (status in ('draft', 'published')),
  published_at timestamptz,
  author_id uuid references auth.users (id) on delete set null,
  seo_title text check (seo_title is null or char_length(seo_title) <= 200),
  seo_description text check (seo_description is null or char_length(seo_description) <= 300),
  tags text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint blog_posts_published_at_required check (status = 'draft' or published_at is not null)
);

drop trigger if exists blog_posts_updated_at on public.blog_posts;
create trigger blog_posts_updated_at before update on public.blog_posts
  for each row execute function public.set_updated_at();

create index if not exists blog_posts_published_idx on public.blog_posts (published_at desc)
  where status = 'published';
create index if not exists blog_posts_tags_idx on public.blog_posts using gin (tags);

alter table public.blog_posts enable row level security;

drop policy if exists "blog_posts: public read published" on public.blog_posts;
create policy "blog_posts: public read published" on public.blog_posts
  for select using ((status = 'published' and published_at <= now()) or public.is_staff());
drop policy if exists "blog_posts: staff write" on public.blog_posts;
create policy "blog_posts: staff write" on public.blog_posts
  for all using (public.is_staff()) with check (public.is_staff());

grant select on public.blog_posts to anon, authenticated;
grant insert, update, delete on public.blog_posts to authenticated;

-- ---------------------------------------------------------------------------
-- Feature flag
-- ---------------------------------------------------------------------------
insert into public.feature_flags (key, enabled, description) values
  ('blog', true, 'Блог (/blog) болон хөлийн “Блог” холбоос')
on conflict (key) do nothing;
