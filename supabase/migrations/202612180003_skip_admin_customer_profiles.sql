-- 202612180003_skip_admin_customer_profiles.sql
-- ----------------------------------------------------------------------------
-- Staff accounts (auth.users.raw_app_meta_data ->> 'role' = 'admin') are not
-- storefront customers. Update the shared signup trigger so new admin users do
-- not receive an automatic customer_profiles row and therefore do not show up
-- in the admin Customers list.
--
-- Customer signup behaviour is unchanged. Safe to run multiple times.
-- ----------------------------------------------------------------------------

begin;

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

commit;
