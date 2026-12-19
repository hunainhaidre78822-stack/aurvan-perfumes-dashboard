begin;

create table if not exists public.product_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint product_categories_name_not_blank check (length(btrim(name)) > 0),
  constraint product_categories_slug_format check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$')
);

create unique index if not exists product_categories_name_lower_unique
  on public.product_categories (lower(name));

alter table public.product_categories enable row level security;

drop policy if exists "Active product categories are publicly readable" on public.product_categories;
create policy "Active product categories are publicly readable"
  on public.product_categories for select
  to anon, authenticated
  using (is_active = true);

drop policy if exists "Admins manage product categories" on public.product_categories;
create policy "Admins manage product categories"
  on public.product_categories for all
  to authenticated
  using ((select (auth.jwt() -> 'app_metadata' ->> 'role')) = 'admin')
  with check ((select (auth.jwt() -> 'app_metadata' ->> 'role')) = 'admin');

revoke all on table public.product_categories from anon, authenticated;
grant select on table public.product_categories to anon, authenticated;
grant insert, update, delete on table public.product_categories to authenticated;

insert into public.product_categories (name, slug)
select distinct
  btrim(p.category),
  trim(both '-' from regexp_replace(lower(btrim(p.category)), '[^a-z0-9]+', '-', 'g'))
from public.products p
where nullif(btrim(p.category), '') is not null
  and trim(both '-' from regexp_replace(lower(btrim(p.category)), '[^a-z0-9]+', '-', 'g')) <> ''
on conflict (slug) do nothing;

insert into public.product_categories (name, slug)
values
  ('Eau de Parfum', 'eau-de-parfum'),
  ('Extrait de Parfum', 'extrait-de-parfum'),
  ('Eau de Toilette', 'eau-de-toilette'),
  ('Attar', 'attar'),
  ('Body Mist', 'body-mist')
on conflict (slug) do nothing;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'product_categories'
  ) then
    alter publication supabase_realtime add table public.product_categories;
  end if;
end $$;

alter table public.product_categories replica identity full;

commit;
