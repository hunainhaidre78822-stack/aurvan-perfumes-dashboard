begin;

alter table public.store_settings
  add column if not exists delivery_rate_config jsonb not null default '{"karachiCityName":"Karachi","karachiFee":200,"sindhFee":300,"outsideSindhFee":350}'::jsonb;

update public.store_settings
set delivery_rate_config = jsonb_build_object(
  'karachiCityName', coalesce(nullif(delivery_rate_config ->> 'karachiCityName', ''), 'Karachi'),
  'karachiFee', coalesce(nullif(delivery_rate_config ->> 'karachiFee', '')::numeric, 200),
  'sindhFee', coalesce(nullif(delivery_rate_config ->> 'sindhFee', '')::numeric, 300),
  'outsideSindhFee', coalesce(nullif(delivery_rate_config ->> 'outsideSindhFee', '')::numeric, 350)
)
where id = 'default';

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
  v_province text := '';
  v_karachi_city text := '';
  v_fee numeric(12, 2);
begin
  select coalesce(s.delivery_fee, 0), coalesce(s.free_delivery_threshold, 0), coalesce(s.delivery_rate_config, '{}'::jsonb)
    into v_base_fee, v_free_threshold, v_config
    from public.store_settings s
    where s.id = 'default';

  v_city := lower(trim(coalesce(new.shipping_address ->> 'city', '')));
  v_province := lower(trim(coalesce(new.shipping_address ->> 'province', '')));
  v_karachi_city := lower(trim(coalesce(v_config ->> 'karachiCityName', 'Karachi')));

  if v_city <> '' and v_city = v_karachi_city then
    v_fee := nullif(v_config ->> 'karachiFee', '')::numeric;
  elsif v_province = 'sindh' then
    v_fee := nullif(v_config ->> 'sindhFee', '')::numeric;
  else
    v_fee := nullif(v_config ->> 'outsideSindhFee', '')::numeric;
  end if;

  v_fee := greatest(0, coalesce(v_fee, v_base_fee));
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
