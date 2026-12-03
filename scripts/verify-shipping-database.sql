begin;

do $test$
declare
  original_cfg jsonb;
  cfg jsonb;
  policy jsonb := '{"enabled":true,"bands":[{"id":"small-parcel","price":375},{"id":"medium-2kg","price":570}]}'::jsonb;
  product_id text := 'shipping-verification-product';
  variant_id text := 'shipping-verification-variant';
  basket jsonb;
  quote jsonb;
  shipping jsonb;
  attempt uuid := gen_random_uuid();
  order_id text;
  session_id text := 'cs_test_shipping_verification';
  rejected boolean;
  parcels jsonb;
  another_attempt uuid := gen_random_uuid();
begin
  select value into original_cfg from md_settings where id=true;
  cfg := coalesce(original_cfg, '{"name":"Shipping fixture","description":"","lowStock":5}'::jsonb)
    || jsonb_build_object('shipping',policy,'freeDelivery',10000,'delivery',495);
  insert into md_settings(id,value) values(true,cfg) on conflict (id) do update set value=excluded.value;
  delete from md_discounts;
  insert into md_categories(id,payload) values('shipping-verification','{"name":"Shipping fixture","archived":false}');
  insert into md_products(id,category_id,payload)
    values(product_id,'shipping-verification','{"name":"Test Bag","image":"/images/test.webp","price":3333,"published":true}');
  insert into md_variants(product_id,id,attributes,sku,stock,enabled,gallery)
    values(product_id,variant_id,'{"colour":"Black"}','TEST-SHIPPING',5,true,'[]');

  basket := jsonb_build_array(jsonb_build_object('productId',product_id,'variantId',variant_id,'quantity',3));
  quote := jsonb_build_array(jsonb_build_object('productId',product_id,'variantId',variant_id,'price',3333));
  shipping := jsonb_build_object('policy',policy,'freeDelivery',10000,'band','medium-2kg');
  perform md_reserve_shipped_checkout(attempt,session_id,false,basket,10569,quote,shipping);
  perform md_reserve_shipped_checkout(attempt,session_id,false,basket,10569,quote,shipping);
  select id into order_id from md_orders where request_id=attempt;
  if (select delivery from md_orders where id=order_id) <> 570
     or (select delivery_service from md_orders where id=order_id) <> 'medium-2kg'
     or (select stock from md_variants where md_variants.product_id='shipping-verification-product' and id=variant_id) <> 2
     or not (md_snapshot(true)->'data'->'orders' @> jsonb_build_array(jsonb_build_object('id',order_id,'deliveryService','medium-2kg'))) then
    raise exception 'The paid-shipping quote, snapshot, or duplicate reservation diverged.';
  end if;
  perform md_settle_checkout(session_id,false,10569,'failed',null,null);
  perform md_settle_checkout(session_id,false,10569,'failed',null,null);
  if (select stock from md_variants where md_variants.product_id='shipping-verification-product' and id=variant_id) <> 5 then
    raise exception 'Checkout cancellation did not restore stock exactly once.';
  end if;


  parcels := jsonb_build_array(
    jsonb_build_object('band','medium-2kg','items',jsonb_build_array(basket->0 || '{"quantity":2}')),
    jsonb_build_object('band','small-parcel','items',jsonb_build_array(basket->0 || '{"quantity":1}'))
  );
  shipping := shipping || jsonb_build_object('band','multiple','parcels',parcels);
  perform md_reserve_shipped_checkout(another_attempt,'cs_test_shipping_split',false,basket,10944,quote,shipping);
  select id into order_id from md_orders where request_id=another_attempt;
  if (select delivery from md_orders where id=order_id) is distinct from 945
     or (select delivery_parcels from md_orders where id=order_id) is distinct from parcels
     or not (md_snapshot(true)->'data'->'orders' @> jsonb_build_array(jsonb_build_object('id',order_id,'deliveryParcels',parcels))) then
    raise exception 'Split postage or owner parcel detail did not persist.';
  end if;
  perform md_settle_checkout('cs_test_shipping_split',false,10944,'failed',null,null);
  rejected := false;
  begin
    perform md_place_priced_order(gen_random_uuid(),'{}',basket,10944,quote,
      shipping || jsonb_build_object('parcels',jsonb_set(parcels,'{1,items,0,quantity}','2')));
  exception when raise_exception then
    if sqlerrm <> 'Delivery parcel plan does not match the basket.' then raise; end if;
    rejected := true;
  end;
  if not rejected then raise exception 'An incorrect allocation was accepted.'; end if;
  rejected := false;
  begin
    perform md_place_priced_order(gen_random_uuid(),'{}',basket,10944,quote,
      shipping || jsonb_build_object('parcels',jsonb_set(parcels,'{1,band}','"unknown"')));
  exception when raise_exception then
    if sqlerrm <> 'Delivery parcel plan is invalid.' then raise; end if;
    rejected := true;
  end;
  if not rejected then raise exception 'An unknown postage band was accepted.'; end if;
  if (select stock from md_variants where md_variants.product_id='shipping-verification-product' and id=variant_id) <> 5 then
    raise exception 'Split cancellation or rejected quote changed stock incorrectly.';
  end if;
  update md_products set payload=jsonb_set(payload,'{price}','4000') where id=product_id;
  quote := jsonb_set(quote,'{0,price}','4000');
  order_id := md_place_priced_order(gen_random_uuid(),'{}',basket,12000,quote,shipping)->>'id';
  if (select delivery from md_orders where id=order_id) is distinct from 0
     or (select delivery_parcels from md_orders where id=order_id) is distinct from parcels then
    raise exception 'Free multi-parcel shipping did not retain its packing plan.';
  end if;
  perform md_order_status(order_id,'Cancelled');
  shipping := shipping - 'parcels';

  update md_products set payload=jsonb_set(payload,'{price}','10000') where id=product_id;
  basket := jsonb_build_array(jsonb_build_object('productId',product_id,'variantId',variant_id,'quantity',1));
  quote := jsonb_build_array(jsonb_build_object('productId',product_id,'variantId',variant_id,'price',10000));
  shipping := shipping || '{"band":"small-parcel"}';
  order_id := md_place_priced_order(gen_random_uuid(),'{}',basket,10000,quote,shipping)->>'id';
  if (select delivery from md_orders where id=order_id) <> 0 then raise exception '£100 must qualify for free delivery.'; end if;

  rejected := false;
  begin
    perform md_place_priced_order(gen_random_uuid(),'{}',basket,10000,quote,shipping || '{"freeDelivery":11000}');
  exception when raise_exception then
    if sqlerrm <> 'Delivery changed. Review your bag before paying.' then raise; end if;
    rejected := true;
  end;
  if not rejected then raise exception 'Stale delivery policy was accepted.'; end if;
  rejected := false;
  begin
    perform md_place_priced_order(gen_random_uuid(),'{}',basket,10000,quote,shipping || '{"band":"invalid"}');
  exception when raise_exception then
    if sqlerrm <> 'Delivery option is unavailable.' then raise; end if;
    rejected := true;
  end;
  if not rejected then raise exception 'Invalid parcel band was accepted.'; end if;
  rejected := false;
  begin
    perform md_place_order(gen_random_uuid(),'{}',basket,10000,quote);
  exception when raise_exception then
    if sqlerrm <> 'Delivery changed. Review your bag before paying.' then raise; end if;
    rejected := true;
  end;
  if not rejected then raise exception 'The legacy endpoint bypassed the parcel policy.'; end if;

  update md_settings set value=cfg - 'shipping' where id=true;
  order_id := md_place_order(gen_random_uuid(),'{}',basket,10000,quote)->>'id';
  if order_id is null then raise exception 'Flat-rate checkout stopped working.'; end if;
  if has_function_privilege('anon','public.md_reserve_shipped_checkout(uuid,text,boolean,jsonb,integer,jsonb,jsonb)','EXECUTE')
     or has_function_privilege('authenticated','public.md_place_priced_order(uuid,jsonb,jsonb,integer,jsonb,jsonb)','EXECUTE')
     or has_table_privilege('anon','public.md_delivery_requests','SELECT') then
    raise exception 'Order functions or customer delivery requests are exposed.';
  end if;
end
$test$;

select 'Shipping database checks passed' as verification;
rollback;
