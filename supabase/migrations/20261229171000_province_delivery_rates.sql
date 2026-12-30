begin;

alter table public.store_settings
  add column if not exists delivery_rate_config jsonb not null default '{"withinCityName":"","withinCity":229.17,"zoneA":298.77,"zoneB":310.37,"zoneC":339.37,"zoneAPlaces":["Karachi","Lahore","Islamabad","Rawalpindi","Faisalabad","Multan","Peshawar","Quetta","Hyderabad","Gujranwala","Sialkot","Bahawalpur","Sukkur","Abbottabad"],"zoneBPlaces":[],"zoneCPlaces":[]}'::jsonb;

create or replace function public.apply_order_delivery_rate()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_base_fee numeric(12, 2) := 0;
  v_free_threshold numeric(12, 2) := 0;
  v_config jsonb := '{}'::jsonb;
  v_city text := '';
  v_town text := '';
  v_within_city text := '';
  v_zone text := '';
  v_fee numeric(12, 2);
begin
  select coalesce(s.delivery_fee, 0), coalesce(s.free_delivery_threshold, 0), coalesce(s.delivery_rate_config, '{}'::jsonb)
    into v_base_fee, v_free_threshold, v_config
    from public.store_settings s
    where s.id = 'default';

  v_city := lower(trim(coalesce(new.shipping_address ->> 'city', '')));
  v_town := lower(trim(coalesce(new.shipping_address ->> 'town', '')));
  v_within_city := lower(trim(coalesce(v_config ->> 'withinCityName', '')));

  if v_within_city <> '' and v_city = v_within_city then
    v_fee := nullif(v_config ->> 'withinCity', '')::numeric;
  else
    if v_town <> '' then
      if exists (select 1 from jsonb_array_elements_text(coalesce(v_config -> 'zoneCPlaces', '[]'::jsonb)) as place(name) where lower(trim(place.name)) = v_town) then
        v_zone := 'zoneC';
      elsif exists (select 1 from jsonb_array_elements_text(coalesce(v_config -> 'zoneBPlaces', '[]'::jsonb)) as place(name) where lower(trim(place.name)) = v_town) then
        v_zone := 'zoneB';
      elsif exists (select 1 from jsonb_array_elements_text(coalesce(v_config -> 'zoneAPlaces', '[]'::jsonb)) as place(name) where lower(trim(place.name)) = v_town) then
        v_zone := 'zoneA';
      end if;
    end if;
    if v_zone = '' and v_city <> '' then
      if exists (select 1 from jsonb_array_elements_text(coalesce(v_config -> 'zoneCPlaces', '[]'::jsonb)) as place(name) where lower(trim(place.name)) = v_city) then
        v_zone := 'zoneC';
      elsif exists (select 1 from jsonb_array_elements_text(coalesce(v_config -> 'zoneBPlaces', '[]'::jsonb)) as place(name) where lower(trim(place.name)) = v_city) then
        v_zone := 'zoneB';
      elsif exists (select 1 from jsonb_array_elements_text(coalesce(v_config -> 'zoneAPlaces', '[]'::jsonb)) as place(name) where lower(trim(place.name)) = v_city) then
        v_zone := 'zoneA';
      end if;
    end if;
    if v_zone in ('zoneA', 'zoneB', 'zoneC') then
      v_fee := nullif(v_config ->> v_zone, '')::numeric;
    end if;
  end if;

  v_fee := greatest(0, coalesce(v_fee, nullif(v_config ->> 'zoneB', '')::numeric, v_base_fee));
  if v_free_threshold > 0 and coalesce(new.subtotal, 0) >= v_free_threshold then
    v_fee := 0;
  end if;

  new.shipping_fee := v_fee;
  new.grand_total := coalesce(new.subtotal, 0) + v_fee;
  return new;
end;
$function$;

drop trigger if exists orders_apply_delivery_rate on public.orders;
create trigger orders_apply_delivery_rate
  before insert on public.orders
  for each row execute function public.apply_order_delivery_rate();

commit;
