begin;

create table if not exists public.product_sizes (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint product_sizes_name_not_blank check (length(btrim(name)) > 0),
  constraint product_sizes_name_unique unique (name)
);

create unique index if not exists product_sizes_name_lower_unique
  on public.product_sizes (lower(name));

insert into public.product_sizes (name, sort_order)
select normalized.name, row_number() over (order by normalized.name)::integer * 10
from (
  select distinct regexp_replace(lower(btrim(size)), '\s*ml$', ' ml') as name
  from public.products
  where nullif(btrim(size), '') is not null
) normalized
on conflict (name) do nothing;

insert into public.product_sizes (name, sort_order)
values ('50 ml', 10)
on conflict (name) do nothing;

update public.products set size = '50 ml' where nullif(btrim(size), '') is null;

update public.products
set size = regexp_replace(lower(btrim(size)), '\s*ml$', ' ml')
where size <> regexp_replace(lower(btrim(size)), '\s*ml$', ' ml');

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.products'::regclass
      and conname = 'products_size_fkey'
  ) then
    alter table public.products
      add constraint products_size_fkey
      foreign key (size) references public.product_sizes (name)
      on update cascade;
  end if;
end $$;

create index if not exists product_sizes_active_sort_idx
  on public.product_sizes (is_active, sort_order, name);

alter table public.product_sizes enable row level security;

drop policy if exists "Active product sizes are publicly readable" on public.product_sizes;
create policy "Active product sizes are publicly readable"
  on public.product_sizes for select
  to anon, authenticated
  using (is_active = true);

drop policy if exists "Admins manage product sizes" on public.product_sizes;
create policy "Admins manage product sizes"
  on public.product_sizes for all
  to authenticated
  using ((select (auth.jwt() -> 'app_metadata' ->> 'role')) = 'admin')
  with check ((select (auth.jwt() -> 'app_metadata' ->> 'role')) = 'admin');

revoke all on table public.product_sizes from anon, authenticated;
grant select on table public.product_sizes to anon, authenticated;
grant insert, update, delete on table public.product_sizes to authenticated;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'product_sizes'
  ) then
    alter publication supabase_realtime add table public.product_sizes;
  end if;
end $$;

alter table public.product_sizes replica identity full;

commit;
