-- ============================================================================
-- Aurvans Perfumes — Complete Supabase schema
-- ----------------------------------------------------------------------------
-- Describes the full database state shared by the customer storefront and
-- the Aurvans Admin dashboard (auth users, catalogue, promotions, cart,
-- wishlist, customer profiles, orders, order items, RPCs, RLS, storage,
-- realtime).
--
-- This file is idempotent and safe to use when setting up a fresh Supabase
-- project. On the EXISTING Aurvans Supabase project, tables and functions
-- already exist — apply the incremental files in supabase/migrations/
-- instead (see supabase/README.md).
--
-- No data is deleted by this file.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Tables
-- ----------------------------------------------------------------------------

create table if not exists public.product_sizes (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint product_sizes_name_not_blank check (length(btrim(name)) > 0)
);

create unique index if not exists product_sizes_name_lower_unique on public.product_sizes (lower(name));
insert into public.product_sizes (name, sort_order) values ('50 ml', 10) on conflict (name) do nothing;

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

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  description text,
  category text not null default 'Eau de Parfum',
  size text not null default '50 ml' references public.product_sizes (name) on update cascade,
  sku text unique,
  price numeric(12, 2),
  compare_at_price numeric(12, 2),
  currency text not null default 'PKR',
  stock_quantity integer not null default 0,
  image_url text,
  images text[] not null default '{}'::text[],
  badge text,
  accent_color text,
  is_active boolean not null default true,
  is_featured boolean not null default false,
  is_new_arrival boolean not null default false,
  is_coming_soon boolean not null default false,
  coming_soon_sort_order integer not null default 0,
  collection_slugs text[] not null default '{}'::text[],
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint products_price_nonnegative check (price is null or price >= 0),
  constraint products_compare_price_nonnegative check (compare_at_price is null or compare_at_price >= 0),
  constraint products_stock_quantity_check check (stock_quantity >= 0)
);

create index if not exists products_active_sort_idx on public.products (is_active, sort_order);
create index if not exists products_coming_soon_sort_idx on public.products (is_active, is_coming_soon, coming_soon_sort_order, sort_order);

create table if not exists public.product_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint product_categories_name_not_blank check (length(btrim(name)) > 0),
  constraint product_categories_slug_format check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*

create table if not exists public.promotion_banners (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  subtitle text,
  image_url text,
  mobile_image_url text,
  cta_label text,
  cta_url text,
  placement text not null default 'mid_page',
  sort_order integer not null default 0,
  is_active boolean not null default true,
  starts_at timestamptz,
  ends_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint promotion_banners_placement_check check (placement in ('hero', 'mid_page', 'popup')),
  constraint promotion_dates_valid check (ends_at is null or starts_at is null or ends_at > starts_at)
);

create index if not exists promotion_banners_live_idx on public.promotion_banners (placement, is_active, sort_order);

create table if not exists public.customer_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  phone text unique,
  full_name text,
  email text,
  address_line1 text,
  address_line2 text,
  city text,
  province text,
  postal_code text,
  country text not null default 'Pakistan',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.cart_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  quantity integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint cart_items_quantity_check check (quantity > 0),
  constraint cart_items_user_id_product_id_key unique (user_id, product_id)
);

create index if not exists cart_items_user_idx on public.cart_items (user_id);

create table if not exists public.wishlist_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint wishlist_items_user_id_product_id_key unique (user_id, product_id)
);

create index if not exists wishlist_items_user_idx on public.wishlist_items (user_id);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete restrict,
  order_number text not null unique,
  status text not null default 'pending',
  payment_status text not null default 'unpaid',
  payment_method text,
  subtotal numeric(12, 2) not null default 0,
  shipping_fee numeric(12, 2) not null default 0,
  discount_total numeric(12, 2) not null default 0,
  grand_total numeric(12, 2) not null default 0,
  currency text not null default 'PKR',
  shipping_name text,
  shipping_phone text,
  shipping_address jsonb not null default '{}'::jsonb,
  customer_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  customer_email text,
  confirmed_at timestamptz,
  delivered_at timestamptz,
  constraint orders_status_check check (status in ('pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded')),
  constraint orders_payment_status_check check (payment_status in ('unpaid', 'pending', 'paid', 'failed', 'refunded')),
  constraint orders_subtotal_check check (subtotal >= 0),
  constraint orders_shipping_fee_check check (shipping_fee >= 0),
  constraint orders_discount_total_check check (discount_total >= 0),
  constraint orders_grand_total_check check (grand_total >= 0)
);

create index if not exists orders_user_created_idx on public.orders (user_id, created_at desc);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  product_name text not null,
  product_sku text,
  product_image_url text,
  quantity integer not null,
  unit_price numeric(12, 2) not null,
  line_total numeric(12, 2) not null,
  created_at timestamptz not null default now(),
  constraint order_items_quantity_check check (quantity > 0),
  constraint order_items_unit_price_check check (unit_price >= 0),
  constraint order_items_line_total_check check (line_total >= 0)
);

create index if not exists order_items_order_idx on public.order_items (order_id);

-- ----------------------------------------------------------------------------
-- 2. Functions & triggers
-- ----------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path to ''
as $function$
begin
  new.updated_at = now();
  return new;
end;
$function$;

create or replace function public.handle_new_customer()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
begin
  -- Staff accounts are not storefront customers.
  if coalesce(new.raw_app_meta_data ->> 'role', '') = 'admin' then
    return new;
  end if;

  insert into public.customer_profiles (id, phone, email, full_name)
  values (
    new.id,
    nullif(new.phone, ''),
    new.email,
    nullif(new.raw_user_meta_data ->> 'full_name', '')
  )
  on conflict (id) do update
    set phone = excluded.phone,
        email = excluded.email;
  return new;
end;
$function$;

create or replace function public.place_customer_order(
  p_items jsonb,
  p_shipping_name text,
  p_shipping_phone text,
  p_shipping_address jsonb,
  p_customer_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_order_id uuid;
  v_order_number text;
  v_subtotal numeric(12, 2) := 0;
  v_item jsonb;
  v_product public.products%rowtype;
  v_quantity integer;
  v_email text;
begin
  if v_user_id is null then
    raise exception 'Please sign in with your email OTP before placing an order.';
  end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Your shopping bag is empty.';
  end if;
  if nullif(trim(p_shipping_name), '') is null or nullif(trim(p_shipping_phone), '') is null then
    raise exception 'Name and phone number are required.';
  end if;

  select email into v_email from auth.users where id = v_user_id;

  for v_item in select value from jsonb_array_elements(p_items)
  loop
    v_quantity := greatest(1, coalesce((v_item->>'quantity')::integer, 1));
    select * into v_product
      from public.products
      where slug = v_item->>'slug' and is_active = true
      for update;
    if not found then
      raise exception 'A product in your bag is no longer available.';
    end if;
    if v_product.price is null then
      raise exception 'Price for % is not available yet. Please contact the store.', v_product.name;
    end if;
    if v_product.stock_quantity < v_quantity then
      raise exception 'Insufficient stock for %.', v_product.name;
    end if;
    v_subtotal := v_subtotal + (v_product.price * v_quantity);
  end loop;

  v_order_number := 'AUR-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));
  insert into public.orders (
    user_id, order_number, customer_email, status, subtotal, grand_total,
    shipping_name, shipping_phone, shipping_address, customer_note
  ) values (
    v_user_id, v_order_number, v_email, 'pending', v_subtotal, v_subtotal,
    trim(p_shipping_name), trim(p_shipping_phone), coalesce(p_shipping_address, '{}'::jsonb), nullif(trim(p_customer_note), '')
  ) returning id into v_order_id;

  for v_item in select value from jsonb_array_elements(p_items)
  loop
    v_quantity := greatest(1, coalesce((v_item->>'quantity')::integer, 1));
    select * into v_product from public.products
      where slug = v_item->>'slug' and is_active = true for update;

    insert into public.order_items (
      order_id, product_id, product_name, product_sku, product_image_url,
      quantity, unit_price, line_total
    ) values (
      v_order_id, v_product.id, v_product.name, v_product.sku, v_product.image_url,
      v_quantity, v_product.price, v_product.price * v_quantity
    );

    update public.products
      set stock_quantity = stock_quantity - v_quantity
      where id = v_product.id;
  end loop;

  return jsonb_build_object(
    'id', v_order_id,
    'order_number', v_order_number,
    'customer_email', v_email,
    'subtotal', v_subtotal,
    'status', 'pending'
  );
end;
$function$;

drop trigger if exists products_set_updated_at on public.products;
create trigger products_set_updated_at
  before update on public.products
  for each row execute function public.set_updated_at();

drop trigger if exists promotion_banners_set_updated_at on public.promotion_banners;
create trigger promotion_banners_set_updated_at
  before update on public.promotion_banners
  for each row execute function public.set_updated_at();

drop trigger if exists customer_profiles_set_updated_at on public.customer_profiles;
create trigger customer_profiles_set_updated_at
  before update on public.customer_profiles
  for each row execute function public.set_updated_at();

drop trigger if exists cart_items_set_updated_at on public.cart_items;
create trigger cart_items_set_updated_at
  before update on public.cart_items
  for each row execute function public.set_updated_at();

drop trigger if exists orders_set_updated_at on public.orders;
create trigger orders_set_updated_at
  before update on public.orders
  for each row execute function public.set_updated_at();

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_customer();

-- ----------------------------------------------------------------------------
-- 3. Row Level Security
-- ----------------------------------------------------------------------------

alter table public.products enable row level security;
alter table public.product_sizes enable row level security;
alter table public.store_settings enable row level security;
alter table public.product_categories enable row level security;
alter table public.promotion_banners enable row level security;
alter table public.customer_profiles enable row level security;
alter table public.cart_items enable row level security;
alter table public.wishlist_items enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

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

-- Product categories: public read of active categories; admins manage everything.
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

-- Products: public read of active products; admins manage everything.
drop policy if exists "Active products are publicly readable" on public.products;
create policy "Active products are publicly readable"
  on public.products for select
  to anon, authenticated
  using (is_active = true);

drop policy if exists "Admins manage products" on public.products;
create policy "Admins manage products"
  on public.products for all
  to authenticated
  using ((select (auth.jwt() -> 'app_metadata' ->> 'role')) = 'admin')
  with check ((select (auth.jwt() -> 'app_metadata' ->> 'role')) = 'admin');

-- Promotions: public read of active, currently-scheduled promotions; admins manage everything.
drop policy if exists "Active current promotions are publicly readable" on public.promotion_banners;
create policy "Active current promotions are publicly readable"
  on public.promotion_banners for select
  to anon, authenticated
  using (
    is_active = true
    and (starts_at is null or starts_at <= now())
    and (ends_at is null or ends_at > now())
  );

drop policy if exists "Admins manage promotions" on public.promotion_banners;
create policy "Admins manage promotions"
  on public.promotion_banners for all
  to authenticated
  using ((select (auth.jwt() -> 'app_metadata' ->> 'role')) = 'admin')
  with check ((select (auth.jwt() -> 'app_metadata' ->> 'role')) = 'admin');

-- Orders: customers read their own orders; admins read all and update status.
drop policy if exists "Customers read own orders" on public.orders;
create policy "Customers read own orders"
  on public.orders for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Admins read all orders" on public.orders;
create policy "Admins read all orders"
  on public.orders for select
  to authenticated
  using ((select (auth.jwt() -> 'app_metadata' ->> 'role')) = 'admin');

drop policy if exists "Admins update orders" on public.orders;
create policy "Admins update orders"
  on public.orders for update
  to authenticated
  using ((select (auth.jwt() -> 'app_metadata' ->> 'role')) = 'admin')
  with check ((select (auth.jwt() -> 'app_metadata' ->> 'role')) = 'admin');

-- Order items: customers read items of their own orders; admins read all.
drop policy if exists "Customers read own order items" on public.order_items;
create policy "Customers read own order items"
  on public.order_items for select
  to authenticated
  using (
    exists (
      select 1
      from public.orders
      where orders.id = order_items.order_id
        and orders.user_id = (select auth.uid())
    )
  );

drop policy if exists "Admins read all order items" on public.order_items;
create policy "Admins read all order items"
  on public.order_items for select
  to authenticated
  using ((select (auth.jwt() -> 'app_metadata' ->> 'role')) = 'admin');

-- Cart + wishlist: customers manage only their own rows.
drop policy if exists "Customers manage own cart" on public.cart_items;
create policy "Customers manage own cart"
  on public.cart_items for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Customers manage own wishlist" on public.wishlist_items;
create policy "Customers manage own wishlist"
  on public.wishlist_items for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Customer profiles: customers read/update their own profile; admins read all.
drop policy if exists "Customers read own profile" on public.customer_profiles;
create policy "Customers read own profile"
  on public.customer_profiles for select
  to authenticated
  using ((select auth.uid()) = id);

drop policy if exists "Customers update own profile" on public.customer_profiles;
create policy "Customers update own profile"
  on public.customer_profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

drop policy if exists "Admins read all customer profiles" on public.customer_profiles;
create policy "Admins read all customer profiles"
  on public.customer_profiles for select
  to authenticated
  using ((select (auth.jwt() -> 'app_metadata' ->> 'role')) = 'admin');

-- ----------------------------------------------------------------------------
-- 4. Table & function grants (least privilege; RLS enforces row access)
-- ----------------------------------------------------------------------------

grant usage on schema public to anon, authenticated;

-- Products, categories & promotions: public read; authenticated gets DML gated by admin RLS.
revoke all on table public.products from anon, authenticated;
grant select on table public.products to anon, authenticated;
grant insert, update, delete on table public.products to authenticated;

revoke all on table public.store_settings from anon, authenticated;
grant select on table public.store_settings to anon, authenticated;
grant insert, update on table public.store_settings to authenticated;

revoke all on table public.product_sizes from anon, authenticated;
grant select on table public.product_sizes to anon, authenticated;
grant insert, update, delete on table public.product_sizes to authenticated;

revoke all on table public.product_categories from anon, authenticated;
grant select on table public.product_categories to anon, authenticated;
grant insert, update, delete on table public.product_categories to authenticated;

revoke all on table public.promotion_banners from anon, authenticated;
grant select on table public.promotion_banners to anon, authenticated;
grant insert, update, delete on table public.promotion_banners to authenticated;

-- Orders & order items: no anon access; authenticated admins may update orders.
revoke all on table public.orders from anon, authenticated;
grant select, update on table public.orders to authenticated;

revoke all on table public.order_items from anon, authenticated;
grant select on table public.order_items to authenticated;

-- Customer profiles: own rows + admin read.
revoke all on table public.customer_profiles from anon, authenticated;
grant select, update on table public.customer_profiles to authenticated;

-- Cart & wishlist: authenticated customers manage their own rows.
revoke all on table public.cart_items from anon, authenticated;
grant select, insert, update, delete on table public.cart_items to authenticated;

revoke all on table public.wishlist_items from anon, authenticated;
grant select, insert, update, delete on table public.wishlist_items to authenticated;

revoke all on function public.place_customer_order(jsonb, text, text, jsonb, text) from public;
grant execute on function public.place_customer_order(jsonb, text, text, jsonb, text) to authenticated;

-- ----------------------------------------------------------------------------
-- 5. Storage: public media bucket with admin-only writes
-- ----------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'aurvans-media',
  'aurvans-media',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Aurvans media is publicly readable" on storage.objects;
create policy "Aurvans media is publicly readable"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'aurvans-media');

drop policy if exists "Admins upload aurvans media" on storage.objects;
create policy "Admins upload aurvans media"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'aurvans-media'
    and (select (auth.jwt() -> 'app_metadata' ->> 'role')) = 'admin'
  );

drop policy if exists "Admins update aurvans media" on storage.objects;
create policy "Admins update aurvans media"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'aurvans-media'
    and (select (auth.jwt() -> 'app_metadata' ->> 'role')) = 'admin'
  )
  with check (
    bucket_id = 'aurvans-media'
    and (select (auth.jwt() -> 'app_metadata' ->> 'role')) = 'admin'
  );

drop policy if exists "Admins delete aurvans media" on storage.objects;
create policy "Admins delete aurvans media"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'aurvans-media'
    and (select (auth.jwt() -> 'app_metadata' ->> 'role')) = 'admin'
  );

-- ----------------------------------------------------------------------------
-- 6. Realtime publication (admin dashboard live refresh; RLS still applies)
-- ----------------------------------------------------------------------------

do $$
declare
  tbl text;
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;

  foreach tbl in array array['orders', 'order_items', 'products', 'product_categories', 'promotion_banners', 'customer_profiles']
  loop
    if not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = tbl
    ) then
      execute format('alter publication supabase_realtime add table public.%I', tbl);
    end if;
  end loop;
end $$;

alter table public.orders replica identity full;
alter table public.order_items replica identity full;
alter table public.products replica identity full;
alter table public.product_categories replica identity full;
alter table public.promotion_banners replica identity full;
alter table public.customer_profiles replica identity full;

)
);

create unique index if not exists product_categories_name_lower_unique
  on public.product_categories (lower(name));

create table if not exists public.promotion_banners (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  subtitle text,
  image_url text,
  mobile_image_url text,
  cta_label text,
  cta_url text,
  placement text not null default 'mid_page',
  sort_order integer not null default 0,
  is_active boolean not null default true,
  starts_at timestamptz,
  ends_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint promotion_banners_placement_check check (placement in ('hero', 'mid_page', 'popup')),
  constraint promotion_dates_valid check (ends_at is null or starts_at is null or ends_at > starts_at)
);

create index if not exists promotion_banners_live_idx on public.promotion_banners (placement, is_active, sort_order);

create table if not exists public.customer_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  phone text unique,
  full_name text,
  email text,
  address_line1 text,
  address_line2 text,
  city text,
  province text,
  postal_code text,
  country text not null default 'Pakistan',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.cart_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  quantity integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint cart_items_quantity_check check (quantity > 0),
  constraint cart_items_user_id_product_id_key unique (user_id, product_id)
);

create index if not exists cart_items_user_idx on public.cart_items (user_id);

create table if not exists public.wishlist_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint wishlist_items_user_id_product_id_key unique (user_id, product_id)
);

create index if not exists wishlist_items_user_idx on public.wishlist_items (user_id);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete restrict,
  order_number text not null unique,
  status text not null default 'pending',
  payment_status text not null default 'unpaid',
  payment_method text,
  subtotal numeric(12, 2) not null default 0,
  shipping_fee numeric(12, 2) not null default 0,
  discount_total numeric(12, 2) not null default 0,
  grand_total numeric(12, 2) not null default 0,
  currency text not null default 'PKR',
  shipping_name text,
  shipping_phone text,
  shipping_address jsonb not null default '{}'::jsonb,
  customer_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  customer_email text,
  confirmed_at timestamptz,
  delivered_at timestamptz,
  constraint orders_status_check check (status in ('pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded')),
  constraint orders_payment_status_check check (payment_status in ('unpaid', 'pending', 'paid', 'failed', 'refunded')),
  constraint orders_subtotal_check check (subtotal >= 0),
  constraint orders_shipping_fee_check check (shipping_fee >= 0),
  constraint orders_discount_total_check check (discount_total >= 0),
  constraint orders_grand_total_check check (grand_total >= 0)
);

create index if not exists orders_user_created_idx on public.orders (user_id, created_at desc);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  product_name text not null,
  product_sku text,
  product_image_url text,
  quantity integer not null,
  unit_price numeric(12, 2) not null,
  line_total numeric(12, 2) not null,
  created_at timestamptz not null default now(),
  constraint order_items_quantity_check check (quantity > 0),
  constraint order_items_unit_price_check check (unit_price >= 0),
  constraint order_items_line_total_check check (line_total >= 0)
);

create index if not exists order_items_order_idx on public.order_items (order_id);

-- ----------------------------------------------------------------------------
-- 2. Functions & triggers
-- ----------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path to ''
as $function$
begin
  new.updated_at = now();
  return new;
end;
$function$;

create or replace function public.handle_new_customer()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
begin
  -- Staff accounts are not storefront customers.
  if coalesce(new.raw_app_meta_data ->> 'role', '') = 'admin' then
    return new;
  end if;

  insert into public.customer_profiles (id, phone, email, full_name)
  values (
    new.id,
    nullif(new.phone, ''),
    new.email,
    nullif(new.raw_user_meta_data ->> 'full_name', '')
  )
  on conflict (id) do update
    set phone = excluded.phone,
        email = excluded.email;
  return new;
end;
$function$;

create or replace function public.place_customer_order(
  p_items jsonb,
  p_shipping_name text,
  p_shipping_phone text,
  p_shipping_address jsonb,
  p_customer_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_order_id uuid;
  v_order_number text;
  v_subtotal numeric(12, 2) := 0;
  v_item jsonb;
  v_product public.products%rowtype;
  v_quantity integer;
  v_email text;
begin
  if v_user_id is null then
    raise exception 'Please sign in with your email OTP before placing an order.';
  end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Your shopping bag is empty.';
  end if;
  if nullif(trim(p_shipping_name), '') is null or nullif(trim(p_shipping_phone), '') is null then
    raise exception 'Name and phone number are required.';
  end if;

  select email into v_email from auth.users where id = v_user_id;

  for v_item in select value from jsonb_array_elements(p_items)
  loop
    v_quantity := greatest(1, coalesce((v_item->>'quantity')::integer, 1));
    select * into v_product
      from public.products
      where slug = v_item->>'slug' and is_active = true
      for update;
    if not found then
      raise exception 'A product in your bag is no longer available.';
    end if;
    if v_product.price is null then
      raise exception 'Price for % is not available yet. Please contact the store.', v_product.name;
    end if;
    if v_product.stock_quantity < v_quantity then
      raise exception 'Insufficient stock for %.', v_product.name;
    end if;
    v_subtotal := v_subtotal + (v_product.price * v_quantity);
  end loop;

  v_order_number := 'AUR-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));
  insert into public.orders (
    user_id, order_number, customer_email, status, subtotal, grand_total,
    shipping_name, shipping_phone, shipping_address, customer_note
  ) values (
    v_user_id, v_order_number, v_email, 'pending', v_subtotal, v_subtotal,
    trim(p_shipping_name), trim(p_shipping_phone), coalesce(p_shipping_address, '{}'::jsonb), nullif(trim(p_customer_note), '')
  ) returning id into v_order_id;

  for v_item in select value from jsonb_array_elements(p_items)
  loop
    v_quantity := greatest(1, coalesce((v_item->>'quantity')::integer, 1));
    select * into v_product from public.products
      where slug = v_item->>'slug' and is_active = true for update;

    insert into public.order_items (
      order_id, product_id, product_name, product_sku, product_image_url,
      quantity, unit_price, line_total
    ) values (
      v_order_id, v_product.id, v_product.name, v_product.sku, v_product.image_url,
      v_quantity, v_product.price, v_product.price * v_quantity
    );

    update public.products
      set stock_quantity = stock_quantity - v_quantity
      where id = v_product.id;
  end loop;

  return jsonb_build_object(
    'id', v_order_id,
    'order_number', v_order_number,
    'customer_email', v_email,
    'subtotal', v_subtotal,
    'status', 'pending'
  );
end;
$function$;

drop trigger if exists products_set_updated_at on public.products;
create trigger products_set_updated_at
  before update on public.products
  for each row execute function public.set_updated_at();

drop trigger if exists promotion_banners_set_updated_at on public.promotion_banners;
create trigger promotion_banners_set_updated_at
  before update on public.promotion_banners
  for each row execute function public.set_updated_at();

drop trigger if exists customer_profiles_set_updated_at on public.customer_profiles;
create trigger customer_profiles_set_updated_at
  before update on public.customer_profiles
  for each row execute function public.set_updated_at();

drop trigger if exists cart_items_set_updated_at on public.cart_items;
create trigger cart_items_set_updated_at
  before update on public.cart_items
  for each row execute function public.set_updated_at();

drop trigger if exists orders_set_updated_at on public.orders;
create trigger orders_set_updated_at
  before update on public.orders
  for each row execute function public.set_updated_at();

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_customer();

-- ----------------------------------------------------------------------------
-- 3. Row Level Security
-- ----------------------------------------------------------------------------

alter table public.products enable row level security;
alter table public.promotion_banners enable row level security;
alter table public.customer_profiles enable row level security;
alter table public.cart_items enable row level security;
alter table public.wishlist_items enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

-- Products: public read of active products; admins manage everything.
drop policy if exists "Active products are publicly readable" on public.products;
create policy "Active products are publicly readable"
  on public.products for select
  to anon, authenticated
  using (is_active = true);

drop policy if exists "Admins manage products" on public.products;
create policy "Admins manage products"
  on public.products for all
  to authenticated
  using ((select (auth.jwt() -> 'app_metadata' ->> 'role')) = 'admin')
  with check ((select (auth.jwt() -> 'app_metadata' ->> 'role')) = 'admin');

-- Promotions: public read of active, currently-scheduled promotions; admins manage everything.
drop policy if exists "Active current promotions are publicly readable" on public.promotion_banners;
create policy "Active current promotions are publicly readable"
  on public.promotion_banners for select
  to anon, authenticated
  using (
    is_active = true
    and (starts_at is null or starts_at <= now())
    and (ends_at is null or ends_at > now())
  );

drop policy if exists "Admins manage promotions" on public.promotion_banners;
create policy "Admins manage promotions"
  on public.promotion_banners for all
  to authenticated
  using ((select (auth.jwt() -> 'app_metadata' ->> 'role')) = 'admin')
  with check ((select (auth.jwt() -> 'app_metadata' ->> 'role')) = 'admin');

-- Orders: customers read their own orders; admins read all and update status.
drop policy if exists "Customers read own orders" on public.orders;
create policy "Customers read own orders"
  on public.orders for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Admins read all orders" on public.orders;
create policy "Admins read all orders"
  on public.orders for select
  to authenticated
  using ((select (auth.jwt() -> 'app_metadata' ->> 'role')) = 'admin');

drop policy if exists "Admins update orders" on public.orders;
create policy "Admins update orders"
  on public.orders for update
  to authenticated
  using ((select (auth.jwt() -> 'app_metadata' ->> 'role')) = 'admin')
  with check ((select (auth.jwt() -> 'app_metadata' ->> 'role')) = 'admin');

-- Order items: customers read items of their own orders; admins read all.
drop policy if exists "Customers read own order items" on public.order_items;
create policy "Customers read own order items"
  on public.order_items for select
  to authenticated
  using (
    exists (
      select 1
      from public.orders
      where orders.id = order_items.order_id
        and orders.user_id = (select auth.uid())
    )
  );

drop policy if exists "Admins read all order items" on public.order_items;
create policy "Admins read all order items"
  on public.order_items for select
  to authenticated
  using ((select (auth.jwt() -> 'app_metadata' ->> 'role')) = 'admin');

-- Cart + wishlist: customers manage only their own rows.
drop policy if exists "Customers manage own cart" on public.cart_items;
create policy "Customers manage own cart"
  on public.cart_items for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Customers manage own wishlist" on public.wishlist_items;
create policy "Customers manage own wishlist"
  on public.wishlist_items for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Customer profiles: customers read/update their own profile; admins read all.
drop policy if exists "Customers read own profile" on public.customer_profiles;
create policy "Customers read own profile"
  on public.customer_profiles for select
  to authenticated
  using ((select auth.uid()) = id);

drop policy if exists "Customers update own profile" on public.customer_profiles;
create policy "Customers update own profile"
  on public.customer_profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

drop policy if exists "Admins read all customer profiles" on public.customer_profiles;
create policy "Admins read all customer profiles"
  on public.customer_profiles for select
  to authenticated
  using ((select (auth.jwt() -> 'app_metadata' ->> 'role')) = 'admin');

-- ----------------------------------------------------------------------------
-- 4. Table & function grants (least privilege; RLS enforces row access)
-- ----------------------------------------------------------------------------

grant usage on schema public to anon, authenticated;

-- Products & promotions: public read; authenticated gets DML gated by admin RLS.
revoke all on table public.products from anon, authenticated;
grant select on table public.products to anon, authenticated;
grant insert, update, delete on table public.products to authenticated;

revoke all on table public.promotion_banners from anon, authenticated;
grant select on table public.promotion_banners to anon, authenticated;
grant insert, update, delete on table public.promotion_banners to authenticated;

-- Orders & order items: no anon access; authenticated admins may update orders.
revoke all on table public.orders from anon, authenticated;
grant select, update on table public.orders to authenticated;

revoke all on table public.order_items from anon, authenticated;
grant select on table public.order_items to authenticated;

-- Customer profiles: own rows + admin read.
revoke all on table public.customer_profiles from anon, authenticated;
grant select, update on table public.customer_profiles to authenticated;

-- Cart & wishlist: authenticated customers manage their own rows.
revoke all on table public.cart_items from anon, authenticated;
grant select, insert, update, delete on table public.cart_items to authenticated;

revoke all on table public.wishlist_items from anon, authenticated;
grant select, insert, update, delete on table public.wishlist_items to authenticated;

revoke all on function public.place_customer_order(jsonb, text, text, jsonb, text) from public;
grant execute on function public.place_customer_order(jsonb, text, text, jsonb, text) to authenticated;

-- ----------------------------------------------------------------------------
-- 5. Storage: public media bucket with admin-only writes
-- ----------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'aurvans-media',
  'aurvans-media',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Aurvans media is publicly readable" on storage.objects;
create policy "Aurvans media is publicly readable"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'aurvans-media');

drop policy if exists "Admins upload aurvans media" on storage.objects;
create policy "Admins upload aurvans media"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'aurvans-media'
    and (select (auth.jwt() -> 'app_metadata' ->> 'role')) = 'admin'
  );

drop policy if exists "Admins update aurvans media" on storage.objects;
create policy "Admins update aurvans media"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'aurvans-media'
    and (select (auth.jwt() -> 'app_metadata' ->> 'role')) = 'admin'
  )
  with check (
    bucket_id = 'aurvans-media'
    and (select (auth.jwt() -> 'app_metadata' ->> 'role')) = 'admin'
  );

drop policy if exists "Admins delete aurvans media" on storage.objects;
create policy "Admins delete aurvans media"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'aurvans-media'
    and (select (auth.jwt() -> 'app_metadata' ->> 'role')) = 'admin'
  );

-- ----------------------------------------------------------------------------
-- 6. Realtime publication (admin dashboard live refresh; RLS still applies)
-- ----------------------------------------------------------------------------

do $$
declare
  tbl text;
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;

  foreach tbl in array array['orders', 'order_items', 'products', 'promotion_banners', 'customer_profiles']
  loop
    if not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = tbl
    ) then
      execute format('alter publication supabase_realtime add table public.%I', tbl);
    end if;
  end loop;
end $$;

alter table public.orders replica identity full;
alter table public.order_items replica identity full;
alter table public.products replica identity full;
alter table public.promotion_banners replica identity full;
alter table public.customer_profiles replica identity full;
