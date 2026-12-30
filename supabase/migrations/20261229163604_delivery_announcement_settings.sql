begin;

create table if not exists public.store_settings (
  id text primary key default 'default',
  delivery_fee numeric(12, 2) not null default 0,
  free_delivery_threshold numeric(12, 2) not null default 10000,
  announcement_enabled boolean not null default true,
  announcement_text text not null default 'COMPLIMENTARY DELIVERY on orders of Rs. {amount} or more',
  updated_at timestamptz not null default now(),
  constraint store_settings_default_row check (id = 'default'),
  constraint store_settings_delivery_fee_nonnegative check (delivery_fee >= 0),
  constraint store_settings_threshold_nonnegative check (free_delivery_threshold >= 0)
);

alter table public.store_settings
  add column if not exists announcement_enabled boolean not null default true,
  add column if not exists announcement_text text not null default 'COMPLIMENTARY DELIVERY on orders of Rs. {amount} or more';

insert into public.store_settings (id)
values ('default')
on conflict (id) do nothing;

alter table public.store_settings enable row level security;

drop policy if exists "Store settings are publicly readable" on public.store_settings;
create policy "Store settings are publicly readable"
  on public.store_settings for select
  to anon, authenticated
  using (id = 'default');

drop policy if exists "Admins manage store settings" on public.store_settings;
create policy "Admins manage store settings"
  on public.store_settings for all
  to authenticated
  using ((select (auth.jwt() -> 'app_metadata' ->> 'role')) = 'admin')
  with check ((select (auth.jwt() -> 'app_metadata' ->> 'role')) = 'admin');

revoke all on table public.store_settings from anon, authenticated;
grant select on table public.store_settings to anon, authenticated;
grant insert, update on table public.store_settings to authenticated;

commit;
