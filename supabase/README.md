# Supabase — Aurvans Perfumes (shared project)

This folder contains the database definition for the **Aurvans Perfumes** storefront + admin dashboard. Both applications share the existing Supabase project:

- Project ref: `lixqkoclylweybnhiycq`
- URL: `https://lixqkoclylweybnhiycq.supabase.co`

Do **not** create a separate Supabase project for the admin dashboard.

## Files

| File | Purpose |
| --- | --- |
| `schema.sql` | Complete, idempotent snapshot of the shared schema (tables, functions/triggers, RLS policies, grants, storage bucket + policies, Realtime publication). Use this only for a brand-new project; on the existing project use the incremental migrations. |
| `migrations/202612180001_admin_dashboard_access.sql` | Adds the missing admin grants and `customer_profiles` admin read policy, and registers Realtime tables + `replica identity full`. |
| `migrations/202612180002_media_storage_bucket.sql` | Creates the public `aurvans-media` bucket (5 MB, JPG/PNG/WEBP/AVIF/GIF) with public read and admin-only write/delete policies. |
| `migrations/202612180003_skip_admin_customer_profiles.sql` | Updates `handle_new_customer()` so admin accounts (`raw_app_meta_data.role = 'admin'`) are not inserted into `customer_profiles`. Customer signup is unchanged. |
| `migrations/202612190001_product_categories.sql` | Creates the admin-managed `product_categories` table, seeds existing product categories, adds public read/admin CRUD RLS and Realtime. |
| `migrations/202612190002_unified_homepage_collections.sql` | Adds homepage collection presentation fields to product categories and seeds the featured collection tiles. |
| `migrations/202612190003_product_new_arrivals.sql` | Adds admin-controlled new-arrival, Coming Soon, and multi-collection product assignments. |
| `migrations/20261229161341_product_sizes.sql` | Creates the admin-managed size library, seeds current product sizes, and requires products to use a saved size. |
| `migrations/20261229163147_coming_soon_sort_order.sql` | Adds a Coming Soon-specific product order, separate from the regular catalogue order. |
| `migrations/20261229163604_delivery_announcement_settings.sql` | Adds database-managed announcement copy and visibility settings. |
| `migrations/20261229171000_province_delivery_rates.sql` | Adds dashboard-managed city/town delivery zones and calculates the order fee on the server. |
| `migrations/20261229172000_karachi_sindh_delivery_fees.sql` | Applies the editable Karachi, rest-of-Sindh, and outside-Sindh checkout rates. |

The original migrations through `202612190001_product_categories.sql` are already applied to the live project. Apply the newer homepage collection and new-arrival migrations when deploying those storefront changes. Every file is idempotent (safe to run again) and wrapped in `begin … commit`.

## How to run in Supabase

1. Open **Supabase Dashboard → SQL Editor → New query**.
2. Paste the full contents of a migration file and click **Run**.
3. Run each migration in numeric order, including `202612190002_unified_homepage_collections.sql`, `202612190003_product_new_arrivals.sql`, `20261229161341_product_sizes.sql`, `20261229163147_coming_soon_sort_order.sql`, `20261229163604_delivery_announcement_settings.sql`, `20261229171000_province_delivery_rates.sql`, and `20261229172000_karachi_sindh_delivery_fees.sql`.
4. For a brand-new project only: run `schema.sql` first (it already includes the final trigger function, bucket and Realtime configuration), then optionally skip the migrations.

### What each migration changes

#### `202612180001_admin_dashboard_access.sql`

- `GRANT SELECT, INSERT, UPDATE, DELETE` on `products` and `promotion_banners` to `authenticated` (existing admin-only RLS policies enforce who can actually write).
- `GRANT SELECT, UPDATE` on `orders` to `authenticated` (admin UPDATE policy already existed; customers have no UPDATE policy so are still denied).
- `GRANT SELECT` on `order_items` and `customer_profiles` to `authenticated`.
- Policy `"Admins read all customer profiles"` on `public.customer_profiles` for `SELECT` where `(auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'`.
- Adds `orders`, `order_items`, `products`, `promotion_banners`, `customer_profiles` to publication `supabase_realtime` if missing.
- `ALTER TABLE … REPLICA IDENTITY FULL` for those five tables so UPDATE/DELETE events carry old-row data for RLS filtering.

It does not drop or delete anything and does not change customer-level access.

#### `202612180002_media_storage_bucket.sql`

- Upserts bucket `aurvans-media` with `public = true`, `file_size_limit = 5242880` (5 MB), allowed MIME types `image/jpeg`, `image/png`, `image/webp`, `image/avif`, `image/gif`.
- `storage.objects` policies:
  - `"Aurvans media is publicly readable"` — `SELECT` for `anon, authenticated` where `bucket_id = 'aurvans-media'`.
  - `"Admins upload aurvans media"` — `INSERT` for `authenticated` where bucket matches and JWT `app_metadata.role = 'admin'`.
  - `"Admins update aurvans media"` — `UPDATE` with the same admin check.
  - `"Admins delete aurvans media"` — `DELETE` with the same admin check.

#### `202612190001_product_categories.sql`

- Creates `public.product_categories` with a unique name/slug, active flag and timestamps.
- Seeds all distinct existing `products.category` values plus the standard fragrance categories. Existing products are not modified.
- Public visitors can read active categories; only admin-role users can create, rename or delete categories.
- Registers the table for Realtime. The dashboard category manager prevents deleting a category while products still use it.

#### `202612190003_product_new_arrivals.sql`

- Adds `products.is_new_arrival`, `products.is_coming_soon`, and `products.collection_slugs` (default empty) so the admin can manage homepage placement and assign products to multiple collection pages without changing their product category.
- Adds an index for active/new-arrival ordering.

#### `20261229161341_product_sizes.sql`

- Creates `product_sizes`, seeds values currently used by products, and adds a foreign key from `products.size` so product sizes must come from the saved library.
- Public visitors can read active sizes; only admin-role users can add or remove sizes. The dashboard blocks removing a size while products still use it.

#### `20261229163147_coming_soon_sort_order.sql`

- Adds `products.coming_soon_sort_order`, which admins can set independently from the regular product sort order. Lower values appear first within the matching Coming Soon section.

#### `20261229163604_delivery_announcement_settings.sql`

- Adds `store_settings.announcement_text` and `announcement_enabled`. The storefront reads both values from the default settings row; `{amount}` is replaced by the configured free-delivery threshold.

#### `202612180003_skip_admin_customer_profiles.sql`

Replaces `public.handle_new_customer()` (the `on_auth_user_created` trigger on `auth.users`):

- If `new.raw_app_meta_data ->> 'role' = 'admin'`, returns without creating a `customer_profiles` row.
- Otherwise performs the original upsert into `customer_profiles` (email, phone, `raw_user_meta_data.full_name`).

Note: if an admin is created through the Dashboard as a normal user and promoted afterwards, the trigger will already have created a profile row. Delete it manually with the SQL below.

## Manual steps (exact checklist)

### 1. Create an admin user

1. **Authentication → Users → Add user → Create new user**.
2. Enter email + strong password, enable **Auto Confirm User** (so the account can sign in immediately), and create the user.
3. **SQL Editor**:

```sql
update auth.users
set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb)
                        || jsonb_build_object('role', 'admin')
where email = 'admin@your-domain.com';

delete from public.customer_profiles
where id = (select id from auth.users where email = 'admin@your-domain.com');
```

4. Sign in at the admin dashboard (`http://localhost:5180`). Sign out/in again if the session existed before the role change.

The role must be in **`raw_app_meta_data`** (`app_metadata` in the JWT). RLS never trusts `raw_user_meta_data` (`user_metadata`).

### 2. Configure the `order-email` Edge Function secrets

The function is already deployed and is invoked by the admin dashboard and storefront with `{ "event": "new_order" | "order_confirmed" | "order_delivered", "order_id": "<uuid>" }`.

Required secrets (currently missing — the function returns HTTP 503 `SMTP is not configured yet...` until they are set):

- `SMTP_HOST`
- `SMTP_PORT`
- `SMTP_USER`
- `SMTP_PASS`
- `SMTP_FROM`

Set them in **Supabase Dashboard → Project Settings / Edge Functions → Secrets** or via CLI:

```powershell
supabase secrets set `
  SMTP_HOST="smtp.your-provider.com" `
  SMTP_PORT="465" `
  SMTP_USER="smtp-user" `
  SMTP_PASS="smtp-password-or-app-key" `
  SMTP_FROM="Aurvans Perfumes <orders@your-domain.com>" `
  --project-ref lixqkoclylweybnhiycq
```

Secrets are server-side only. Never add them (or a `service_role` key) to `VITE_*` environment files.

## Verification queries

Run in the SQL Editor after applying migrations:

```sql
-- 1. Table grants for authenticated
select table_name, privilege_type
from information_schema.role_table_grants
where grantee = 'authenticated'
  and table_schema = 'public'
  and table_name in ('products', 'product_categories', 'promotion_banners', 'orders', 'order_items', 'customer_profiles')
order by table_name, privilege_type;

-- 2. Admin policy on customer_profiles
select policyname, cmd, roles, qual
from pg_policies
where schemaname = 'public' and tablename = 'customer_profiles';

-- 3. Realtime publication tables + replica identity
select tablename from pg_publication_tables
where pubname = 'supabase_realtime' and schemaname = 'public'
order by tablename;

select relname, relreplident
from pg_class
where relnamespace = 'public'::regnamespace
  and relname in ('orders', 'order_items', 'products', 'promotion_banners', 'customer_profiles');

-- 4. Storage bucket + policies
select id, public, file_size_limit, allowed_mime_types from storage.buckets where id = 'aurvans-media';

select policyname, cmd from pg_policies
where schemaname = 'storage' and tablename = 'objects' and policyname like '%aurvans%';

-- 5. Trigger function includes the admin skip
select prosrc from pg_proc where proname = 'handle_new_customer';
```

Expected:

- Grants: `products` / `promotion_banners` have SELECT, INSERT, UPDATE, DELETE; `orders` has SELECT, UPDATE; `order_items` SELECT; `customer_profiles` SELECT, UPDATE.
- Policies on `customer_profiles`: `Customers read own profile`, `Customers update own profile`, `Admins read all customer profiles`.
- Realtime tables: `customer_profiles`, `order_items`, `orders`, `product_categories`, `products`, `promotion_banners`; `relreplident = 'f'` for all five.
- Bucket `aurvans-media` exists, `public = true`, limit `5242880`.
- Four storage policies: `Aurvans media is publicly readable`, `Admins upload aurvans media`, `Admins update aurvans media`, `Admins delete aurvans media`.
- `handle_new_customer` body contains `raw_app_meta_data ->> 'role'` check.

## RLS summary

- **Products**: public (`anon` + `authenticated`) reads only `is_active = true`; admins (`app_metadata.role = 'admin'`) full CRUD.
- **Promotion banners**: public reads only `is_active = true` **and** within `starts_at` ≤ now < `ends_at` (null = open-ended); admins full CRUD.
- **Orders**: customers read their own rows; admins read all and update (status, timestamps, etc.). No anon access. No customer update policy.
- **Order items**: customers read items belonging to their own orders; admins read all. Rows are created only through the `place_customer_order` RPC (security definer).
- **Customer profiles**: customers read/update their own row; admins read all. No auth secrets are stored in `customer_profiles`.
- **Cart / wishlist**: customers manage their own rows only.
- **Storage**: public read of `aurvans-media`; admin-only insert/update/delete.

## Realtime notes

- Migration `0001` publishes `orders`, `order_items`, `products`, `promotion_banners`, `customer_profiles` to `supabase_realtime` and sets `replica identity full`.
- Supabase Realtime applies RLS to change events. Admins subscribed with their JWT receive all rows; anonymous storefront visitors only receive events for publicly visible rows. When a product is deactivated or promotion paused, the anonymous tab will not get an event for that row — the storefront compensates with a refresh on focus/visibility (after 15 s stale) and a 30 s interval while visible.
- Replica identity full is required so UPDATE/DELETE events respect RLS for the old row.

## Safety / rollback notes

- No migration removes tables, columns or data.
- To revert `0003` only, restore the original `handle_new_customer()` body from `schema.sql` history (the original body simply upserted into `customer_profiles` for every new auth user).
- To revert `0002`, drop the four policies and delete the `aurvans-media` bucket via Dashboard/Storage API (only if it contains no objects you need).
- To revert `0001`, drop the `"Admins read all customer profiles"` policy and remove tables from the publication; the added grants are harmless on their own because RLS still gates all admin rows.
