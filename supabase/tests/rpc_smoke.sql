
insert into auth.users (id, phone, raw_user_meta_data) values ('aaaaaaaa-0000-0000-0000-000000000001','97699112233','{"full_name":"Бат"}');
select phone, full_name, points_balance from profiles;
-- guest order then signup link check later
select * from create_order(jsonb_build_object(
  'customer_name','Дорж','phone','88112233','shipping_address','{"province":"СБД"}','delivery_method','ub_standard',
  'items', jsonb_build_array(jsonb_build_object('variant_id',(select id from product_variants where sku='HN-BLK'),'quantity',2))));
-- user order
select * from create_order(jsonb_build_object(
  'user_id','aaaaaaaa-0000-0000-0000-000000000001','customer_name','Бат','phone','99112233','shipping_address','{}','delivery_method','pickup',
  'items', jsonb_build_array(
     jsonb_build_object('variant_id',(select id from product_variants where sku='WM-90'),'quantity',1),
     jsonb_build_object('variant_id',(select id from product_variants where sku='PLATE-BLK-S'),'quantity',1,'customization','{"mainText":"9911 2233"}'))));
select sku, stock, reserved from product_variants where sku in ('HN-BLK','WM-90','PLATE-BLK-S');
select mark_order_paid((select id from orders where user_id is not null));
select mark_order_paid((select id from orders where user_id is not null)); -- idempotent
select sku, stock, reserved from product_variants where sku in ('WM-90','PLATE-BLK-S');
select number, status, subtotal, total, points_earned from orders order by created_at;
select points_balance from profiles;
-- redeem points
select * from create_order(jsonb_build_object(
  'user_id','aaaaaaaa-0000-0000-0000-000000000001','customer_name','Бат','phone','99112233','shipping_address','{}','delivery_method','pickup','points_to_use', 99999,
  'items', jsonb_build_array(jsonb_build_object('variant_id',(select id from product_variants where sku='HN-BRZ'),'quantity',1))));
select points_balance from profiles;
-- expire & release
update inventory_reservations set expires_at = now() - interval '1 min' where status='active';
select release_expired_reservations();
select points_balance from profiles;
select sku, stock, reserved from product_variants where sku in ('HN-BLK','HN-BRZ');
select number, status from orders order by created_at;
-- stock overflow
do $$ begin
  perform * from create_order(jsonb_build_object('customer_name','x','phone','8','shipping_address','{}','delivery_method','pickup',
    'items', jsonb_build_array(jsonb_build_object('variant_id',(select id from product_variants where sku='WM-90'),'quantity',5))));
  raise exception 'should have failed';
exception when sqlstate 'P0001' then raise notice 'OK: %', sqlerrm; end $$;
-- guest linking on signup
insert into auth.users (id, phone) values ('aaaaaaaa-0000-0000-0000-000000000002','+976 8811-2233');
select number, user_id is not null as linked from orders where phone='88112233';
grant select, insert, update, delete on all tables in schema public to anon, authenticated, service_role;
set role authenticated; select set_config('request.jwt.claim.sub','aaaaaaaa-0000-0000-0000-000000000001', false);
select count(*) as my_orders from orders;
select count(*) as visible_products from products;
select count(*) as verifs from phone_verifications;
do $$ begin update profiles set role='super_admin'; raise exception 'should fail'; exception when others then raise notice 'OK role guard: %', sqlerrm; end $$;
do $$ begin perform create_order('{}'); exception when others then raise notice 'OK rpc locked: %', sqlerrm; end $$;
reset role;
set role anon; select set_config('request.jwt.claim.sub','', false);
select count(*) anon_orders from orders; select count(*) anon_products from products;
