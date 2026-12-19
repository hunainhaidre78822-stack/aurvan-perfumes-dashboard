-- Shared product categories and homepage collections.
begin;

alter table public.product_categories
  add column if not exists display_title text,
  add column if not exists caption text,
  add column if not exists image_url text,
  add column if not exists target_url text not null default '#bestsellers',
  add column if not exists sort_order integer not null default 100,
  add column if not exists show_on_homepage boolean not null default false;

create index if not exists product_categories_homepage_order_idx
  on public.product_categories (show_on_homepage, is_active, sort_order);

insert into public.product_categories
  (name, slug, display_title, caption, target_url, sort_order, show_on_homepage, is_active, image_url)
values
  ('BEST SELLERS', 'best-sellers', 'The Aurevan favourites', 'BEST SELLERS', '#bestsellers', 1, true, true, '/images/search-gold-bottle.jpg'),
  ('MEN', 'men', 'Fragrances for him', 'MEN', '#bestsellers', 2, true, true, '/images/search-amber-product.jpg'),
  ('WOMEN', 'women', 'Fragrances for her', 'WOMEN', '#bestsellers', 3, true, true, '/images/search-flatlay.jpg'),
  ('UNISEX', 'unisex', 'For everyone', 'UNISEX', '#bestsellers', 4, true, true, '/images/search-minimal-product.jpg'),
  ('OUD', 'oud', 'Deep and smoky notes', 'OUD', '#bestsellers', 5, true, true, '/images/search-boutique.jpg'),
  ('GIFT SETS', 'gift-sets', 'A little ceremony to share', 'GIFT SETS', '#coming-soon', 6, true, true, '/images/search-clear-product.jpg'),
  ('COLLECTIONS', 'collections', 'Explore the Aurevan world', 'COLLECTIONS', '#bestsellers', 7, true, true, '/images/hero-banner.jpeg')
on conflict (slug) do update set
  display_title = excluded.display_title,
  caption = excluded.caption,
  image_url = coalesce(public.product_categories.image_url, excluded.image_url),
  target_url = excluded.target_url,
  sort_order = excluded.sort_order,
  show_on_homepage = true,
  updated_at = now();

grant select on public.product_categories to anon, authenticated;
grant insert, update, delete on public.product_categories to authenticated;

commit;
