-- Full receipts are restricted to the account owner and staff.
-- Guest orders have a separate, reduced tracking view.
create or replace function public.track_order(p_order_number text, p_phone text default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  o public.orders%rowtype;
  uid uuid := auth.uid();
  digits_given text := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
  digits_order text;
  private_view boolean;
  result jsonb;
begin
  select * into o from public.orders where order_number = upper(trim(p_order_number));
  if not found then return null; end if;
  private_view := (uid is not null and o.customer_id is not distinct from uid)
                  or public.is_staff(uid);
  if private_view is not true then
    if o.customer_id is not null or o.source <> 'online' then return null; end if;
    digits_order := regexp_replace(coalesce(o.phone, ''), '\D', '', 'g');
    -- Treat a Pakistani country code and domestic trunk prefix equivalently.
    digits_order := regexp_replace(digits_order, '^(0092|92|0)([0-9]{10})$', '\2');
    digits_given := regexp_replace(digits_given, '^(0092|92|0)([0-9]{10})$', '\2');
    if length(digits_given) not between 9 and 15 or digits_given <> digits_order then
      return null;
    end if;
  end if;
  result := jsonb_build_object(
    'order_number', o.order_number, 'payment', o.payment, 'payment_status', o.payment_status,
    'source', o.source, 'status', o.status,
    'subtotal', o.subtotal, 'discount', o.discount, 'delivery_fee', o.delivery_fee,
    'tax', o.tax, 'total', o.total, 'placed_at', o.placed_at,
    'order_items', coalesce((select jsonb_agg(jsonb_build_object('name', i.name, 'qty', i.qty, 'size', i.size,
                               'price', i.price, 'product_id', i.product_id, 'addons', i.addons)
                               order by i.created_at)
                             from public.order_items i where i.order_id = o.id), '[]'::jsonb));
  if private_view then
    result := result || jsonb_build_object(
      'customer_name', o.customer_name, 'phone', o.phone, 'address', o.address, 'notes', o.notes,
      'transaction_id', o.transaction_id, 'payment_account_name', o.payment_account_name,
      'promo_code', o.promo_code, 'alarm_acknowledged_at', o.alarm_acknowledged_at);
  end if;
  return result;
end $$;

revoke insert on public.reviews, public.contact_messages, public.newsletter_subscribers from anon, authenticated;
-- App callers can submit content, not record identifiers or timestamps.
grant insert (author, rating, body, product_name, status) on public.reviews to anon, authenticated;
grant insert (name, email, subject, message) on public.contact_messages to anon, authenticated;
grant insert (email) on public.newsletter_subscribers to anon, authenticated;
