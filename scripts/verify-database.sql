begin;
do $$
declare pid text;vid text;cart jsonb;quote jsonb;result jsonb;again jsonb;rid uuid:=gen_random_uuid();before_stock integer;current_stock integer;cfg jsonb;expected integer;oid text;
begin
 select product_id,id into pid,vid from public.md_variants where product_id='red-tracksuit' limit 1;
 if pid is null then raise exception 'Test product missing';end if;
 update public.md_products set payload=jsonb_set(jsonb_set(payload,'{published}','true'),'{archived}','false') where id=pid;
 update public.md_products set payload=jsonb_set(payload,'{price}','100') where id=pid;
 update public.md_variants set stock=2,enabled=true where product_id=pid and id=vid;
 select value into cfg from public.md_settings where id=true;expected:=100+(cfg->>'delivery')::integer;
 cart:=jsonb_build_array(jsonb_build_object('productId',pid,'variantId',vid,'quantity',1));quote:=jsonb_build_array(jsonb_build_object('productId',pid,'variantId',vid,'price',100));
 result:=public.md_place_order(rid,'{"name":"Integration Test","email":"test@example.invalid","address":"Test","city":"Test","postcode":"TEST","country":"UK"}',cart,expected,quote);
 oid:=result->>'id';if oid is null then raise exception 'No order created';end if;
 if (select (snapshot->>'original')::integer from md_order_items where order_id=oid) is distinct from 100 then raise exception 'Order did not snapshot the shared base price';end if;
 select stock into current_stock from public.md_variants where product_id=pid and id=vid;if current_stock<>1 then raise exception 'Stock was not decremented once';end if;
 again:=public.md_place_order(rid,'{}',cart,expected,quote);if result<>again then raise exception 'Idempotency failed';end if;
 select stock into current_stock from public.md_variants where product_id=pid and id=vid;if current_stock<>1 then raise exception 'Duplicate request decremented stock';end if;
 perform public.md_order_status(oid,'Cancelled');perform public.md_order_status(oid,'Cancelled');
 select stock into current_stock from public.md_variants where product_id=pid and id=vid;if current_stock<>2 then raise exception 'Cancellation did not restore stock once';end if;
 begin
 perform public.md_place_order(gen_random_uuid(),'{}',cart,0,quote);raise exception 'PRICE_TEST_FAILED';
 exception when others then if sqlerrm='PRICE_TEST_FAILED' then raise;end if;end;
 begin
 perform public.md_place_order(gen_random_uuid(),'{}',jsonb_build_array(jsonb_build_object('productId',pid,'variantId',vid,'quantity',3)),expected,quote);raise exception 'STOCK_TEST_FAILED';
 exception when others then if sqlerrm='STOCK_TEST_FAILED' then raise;end if;end;
 insert into md_discounts(id,payload) values('verification-rounding','{"id":"verification-rounding","name":"Rounding test","target":"products","products":[],"kind":"percent","value":55,"enabled":true}');
 insert into md_discount_products values('verification-rounding',pid);
 update public.md_products set payload=jsonb_set(payload,'{price}','50') where id=pid;
 if md_price(pid,vid)<>23 then raise exception 'Half-penny rounding diverged from frontend';end if;
 delete from md_discounts where id='verification-rounding';
 insert into md_discounts(id,payload) values('verification-storewide','{"name":"Test all products","target":"all","kind":"percent","value":20,"enabled":true}');
 if exists(select 1 from md_variants where product_id=pid and md_price(product_id,id) is distinct from 40) then raise exception 'Variation prices differ under a store-wide discount';end if;
 delete from md_discounts where id='verification-storewide';
 if has_function_privilege('anon','public.md_snapshot(boolean)','EXECUTE') or has_function_privilege('authenticated','public.md_save_state(jsonb,bigint)','EXECUTE') then raise exception 'Private function exposed';end if;
 if exists(select 1 from pg_tables where schemaname='public' and tablename like 'md_%' and not rowsecurity) then raise exception 'RLS missing';end if;
 if has_table_privilege('anon','public.md_orders','SELECT') or has_table_privilege('authenticated','public.md_variants','UPDATE') then raise exception 'Private table exposed';end if;
end$$;
do $$
declare state jsonb; rev bigint; p1 text; p2 text; image text:='https://res.cloudinary.com/bvtfk8xc/image/upload/verification-only.webp';
begin
 select id into p1 from md_products order by id limit 1;
 select id into p2 from md_products where id<>p1 order by id limit 1;
 insert into md_media(id,public_id,url) values('verification-only','marvdeluxe/verification-only',image);
 update md_products set payload=jsonb_set(payload,'{verificationImage}',to_jsonb(image)) where id in (p1,p2);
 state:=md_snapshot(true);rev:=(state->>'revision')::bigint;
 begin
 perform md_save_state(state->'data',rev-1);raise exception 'REVISION_TEST_FAILED';
 exception when others then if sqlerrm='REVISION_TEST_FAILED' then raise;end if;end;
 -- Remove one reference. The shared photograph must not be queued for deletion.
 select jsonb_set(state,'{data,catalogue,products}',(select jsonb_agg(case when x->>'slug'=p1 then x-'verificationImage' else x end) from jsonb_array_elements(state->'data'->'catalogue'->'products')x)) into state;
 state:=md_save_state(state->'data',rev);
 if exists(select 1 from md_outbox where kind='media.delete' and payload->>'id'='verification-only') then raise exception 'Shared media was queued prematurely';end if;
 rev:=(state->>'revision')::bigint;
 select jsonb_set(state,'{data,catalogue,products}',(select jsonb_agg(x-'verificationImage') from jsonb_array_elements(state->'data'->'catalogue'->'products')x)) into state;
 perform md_save_state(state->'data',rev);
 if not exists(select 1 from md_outbox where kind='media.delete' and payload->>'id'='verification-only') then raise exception 'Unused media was not queued atomically';end if;
end$$;
select 'PASS: atomic orders, idempotency, stock limits, price checks, cancellation, private tables, RLS, revision conflicts and shared media cleanup. All test changes rolled back.' as verification;
rollback;
