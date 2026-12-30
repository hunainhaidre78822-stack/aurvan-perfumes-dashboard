begin;

alter table public.products
  add column if not exists coming_soon_sort_order integer not null default 0;

create index if not exists products_coming_soon_sort_idx
  on public.products (is_active, is_coming_soon, coming_soon_sort_order, sort_order);

commit;
