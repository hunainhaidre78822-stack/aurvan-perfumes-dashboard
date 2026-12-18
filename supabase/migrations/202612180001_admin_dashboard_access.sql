-- ============================================================================
-- Migration 202612180001 — Admin dashboard access (safe, non-destructive)
-- ----------------------------------------------------------------------------
-- Context: the live Aurvans Supabase project already has all tables, RLS
-- policies and the order-email Edge Function. The original deployment granted
-- authenticated users only SELECT on products/promotion_banners and only
-- SELECT on orders, and had no policy letting admins read customer_profiles.
-- RLS policies for "Admins manage products", "Admins manage promotions" and
-- "Admins update orders" already existed, but the matching table privileges
-- were missing. Realtime had no tables registered in supabase_realtime.
--
-- This migration only ADDS grants, one SELECT policy, publication membership
-- and replica identity. It does not drop tables/columns, delete data or
-- change existing customers' access. Safe to run more than once.
-- ============================================================================

begin;

-- 1. Catalogue & promotions: authenticated users need DML privileges so the
--    existing admin-only RLS policies can take effect. Non-admins remain
--    blocked by RLS (they can only read active rows).
grant select, insert, update, delete on table public.products to authenticated;
grant select, insert, update, delete on table public.promotion_banners to authenticated;

-- 2. Orders: admin UPDATE RLS policy exists ("Admins update orders") but the
--    UPDATE privilege was never granted. Customers still cannot update orders
--    because no customer UPDATE policy exists and the policy requires admin.
grant select, update on table public.orders to authenticated;

-- 3. Order items: ensure admin/customer SELECT policies are backed by grant.
grant select on table public.order_items to authenticated;

-- 4. Customer profiles: customers keep read/update of their own row; allow
--    admins to read all profiles for the Customers module.
grant select on table public.customer_profiles to authenticated;

drop policy if exists "Admins read all customer profiles" on public.customer_profiles;
create policy "Admins read all customer profiles"
  on public.customer_profiles for select
  to authenticated
  using ((select (auth.jwt() -> 'app_metadata' ->> 'role')) = 'admin');

-- 5. Realtime: publish the tables the dashboard subscribes to. RLS is still
--    enforced for Realtime events, so only admins receive admin-only rows.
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

-- Include full old-row data in Realtime events so UPDATE/DELETE events also
-- respect RLS filtering for subscribed admin clients.
alter table public.orders replica identity full;
alter table public.order_items replica identity full;
alter table public.products replica identity full;
alter table public.promotion_banners replica identity full;
alter table public.customer_profiles replica identity full;

commit;
