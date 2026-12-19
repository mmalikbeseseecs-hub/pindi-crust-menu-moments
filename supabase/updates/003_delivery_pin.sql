begin;
set local lock_timeout = '3s';
-- A transaction-local default attaches a pin only to the original insert.
-- Idempotent retries never change the address or location of an existing order.
alter table public.orders add column if not exists delivery_location jsonb
  check (delivery_location is null or coalesce((
    jsonb_typeof(delivery_location) = 'object'
    and delivery_location - 'lat' - 'lng' = '{}'::jsonb
    and jsonb_typeof(delivery_location->'lat') = 'number'
    and jsonb_typeof(delivery_location->'lng') = 'number'
    and (delivery_location->>'lat')::numeric between -90 and 90
    and (delivery_location->>'lng')::numeric between -180 and 180
  ), false));
alter table public.orders alter column delivery_location
  set default nullif(current_setting('pindi.delivery_location', true), '')::jsonb;

create or replace function public.place_delivery_order(
  p_location jsonb,
  p_customer_name text, p_phone text, p_address text, p_payment text, p_source text,
  p_notes text default null, p_transaction_id text default null, p_promo_code text default null,
  p_manual_discount_percent numeric default 0, p_items jsonb default '[]'::jsonb,
  p_idempotency_key text default null, p_payment_account_name text default null
) returns table (order_number text, subtotal numeric, discount numeric, delivery_fee numeric, tax numeric, total numeric)
language plpgsql security definer set search_path = public as $$
begin
  if p_source is distinct from 'online' or p_location is null or length(p_location::text) > 100 then
    raise exception 'PC: Invalid delivery pin.';
  end if;
  perform set_config('pindi.delivery_location', p_location::text, true);
  return query select * from public.place_order_with_payment_details(
    p_customer_name, p_phone, p_address, p_payment, p_source, p_notes, p_transaction_id,
    p_promo_code, p_manual_discount_percent, p_items, p_idempotency_key, p_payment_account_name);
  perform set_config('pindi.delivery_location', '', true);
end $$;
revoke all on function public.place_delivery_order(jsonb, text, text, text, text, text, text, text, text, numeric, jsonb, text, text) from public;
grant execute on function public.place_delivery_order(jsonb, text, text, text, text, text, text, text, text, numeric, jsonb, text, text) to anon, authenticated;
notify pgrst, 'reload schema';
commit;
