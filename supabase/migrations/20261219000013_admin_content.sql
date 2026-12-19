-- Admin content: home page block layout.
--
-- settings.home_sections: ordered list of home page blocks
--   [{ type, enabled, title?, categoryId?, limit? }]
-- type ∈ categories | featured | new_arrivals | best_sellers | category_products | factory_banner | cnc_promo
-- The default matches the home layout before this setting existed, so nothing
-- changes visually until staff edit it in /admin/home-sections.
--
-- RLS: the existing settings policies apply (public read, super_admin write).
-- Operators edit this key through a server action that checks the role and then
-- writes with the service-role client, so no policy change is needed.

insert into public.settings (key, value) values
  ('home_sections', '[
     {"type": "categories", "enabled": true},
     {"type": "featured", "enabled": true, "limit": 8},
     {"type": "factory_banner", "enabled": true},
     {"type": "cnc_promo", "enabled": true},
     {"type": "new_arrivals", "enabled": false, "limit": 8},
     {"type": "best_sellers", "enabled": false, "limit": 8}
   ]')
on conflict (key) do nothing;

-- Hero slides are listed by position on every home page render.
create index if not exists hero_slides_position_idx on public.hero_slides (position);
