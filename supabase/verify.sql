-- Read-only deployment check. Each result should be true.
with expected(name) as (
  select unnest(array[
    'profiles','user_roles','categories','products','add_ons','offers','branches',
    'reviews','store_settings','payment_settings','maintenance_settings','brand_settings',
    'promo_codes','orders','order_items','saved_addresses','notifications','customer_notes',
    'contact_messages','newsletter_subscribers','inventory_items','reports','activity_logs'
  ])
), routines as (
  select
    to_regprocedure('public.place_order_with_payment_details(text,text,text,text,text,text,text,text,numeric,jsonb,text,text)') as checkout,
    to_regprocedure('public.track_order(text,text)') as tracking,
    to_regprocedure('public.verify_order_payment(text)') as verification
)
select
  not exists (
    select 1 from expected e left join pg_tables t
      on t.schemaname = 'public' and t.tablename = e.name
    where t.rowsecurity is not true
  ) as all_tables_with_rls,
  exists (
    select 1 from pg_trigger
    where tgrelid = 'auth.users'::regclass and tgname = 'on_auth_user_created'
      and tgenabled in ('O','A')
  ) as signup_trigger,
  coalesce(has_function_privilege('anon', checkout, 'execute')
    and has_function_privilege('anon', tracking, 'execute'), false) as guest_order_access,
  coalesce(has_function_privilege('authenticated', verification, 'execute')
    and not has_function_privilege('anon', verification, 'execute'), false) as payment_rpc_grants,
  not exists (
    select 1 from (values ('reviews','body'), ('contact_messages','message'),
                          ('newsletter_subscribers','email')) as form(tab, field)
      cross join (values ('anon'), ('authenticated')) as caller(db_role)
    where not has_column_privilege(db_role, 'public.' || tab, field, 'insert')
       or has_column_privilege(db_role, 'public.' || tab, 'id', 'insert')
       or has_column_privilege(db_role, 'public.' || tab, 'created_at', 'insert')
  ) as form_column_grants,
  (select count(distinct tablename) = 3 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public'
      and tablename in ('orders','order_items','notifications')) as realtime,
  exists (select 1 from storage.buckets where id = 'brand-assets' and public) as asset_bucket
from routines;
