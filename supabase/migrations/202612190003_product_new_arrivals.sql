begin;

alter table public.products
  add column if not exists is_new_arrival boolean not null default false,
  add column if not exists is_coming_soon boolean not null default false,
  add column if not exists collection_slugs text[] not null default '{}'::text[];

create index if not exists products_new_arrival_sort_idx
  on public.products (is_active, is_new_arrival, sort_order);

commit;
