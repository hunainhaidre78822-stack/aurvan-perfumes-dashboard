-- ============================================================================
-- Migration 202612180002 — Media storage bucket for admin image uploads
-- ----------------------------------------------------------------------------
-- Creates the public "aurvans-media" bucket used by the dashboard for product
-- and promotion images. Public read is required so the storefront can render
-- uploaded images; writes are restricted to authenticated admins through
-- storage.objects RLS policies. Safe to run more than once.
--
-- Limit: 5 MB per file. Allowed types: JPG, PNG, WEBP, AVIF, GIF.
-- ============================================================================

begin;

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

-- Public read for storefront + dashboard previews.
drop policy if exists "Aurvans media is publicly readable" on storage.objects;
create policy "Aurvans media is publicly readable"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'aurvans-media');

-- Only admins (app_metadata.role = 'admin') may upload, overwrite or delete.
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

commit;
