begin;

do $test$
declare cfg jsonb; rates jsonb; item jsonb; cart jsonb; parts jsonb; lines jsonb; quote jsonb; rid uuid; oid text;
begin
  select value into cfg from md_settings where id;
  rates := '{"version":"fixture","countries":{"DE":{"letter":"E","small":"DE","medium":"DE"},"US":{"letter":"E","small":"DE","medium":"DE","review":true}},"letter":{"E":[980,990,1050,1090]},"small":{"DE":[815,940,995,995,995,995,995]},"medium":{"DE":[1170,1170,1260,1370,1435,1575,1935,2980,3745]}}';
  cfg := coalesce(cfg, '{"name":"Shipping fixture","description":"","lowStock":5}'::jsonb)
    || jsonb_build_object('shipping','{"enabled":true,"bands":[{"id":"small-parcel","price":375}]}'::jsonb,'internationalShipping',rates,'freeDelivery',10000,'delivery',495);
  insert into md_settings(id,value) values(true,cfg) on conflict (id) do update set value=excluded.value;
  delete from md_discounts;
  insert into md_categories(id,payload) values('int-fixture','{"name":"Shipping fixture","archived":false}');
  insert into md_products(id,category_id,payload) values('int-fixture','int-fixture','{"name":"Test Bag","price":6000,"published":true}');
  insert into md_variants(product_id,id,attributes,sku,stock,enabled,gallery) values('int-fixture','int-fixture','{}','INT-FIXTURE',5,true,'[]');

  if jsonb_array_length(md_international_postage(rates,'US')) <> 0 or jsonb_array_length(md_international_postage(rates,'ZZ')) <> 0
     or jsonb_array_length(md_international_postage(rates,'DE')) <> 20
     or jsonb_array_length(md_international_postage(jsonb_set(rates,'{countries,DE,paused}','true'),'DE')) <> 0 then
    raise exception 'International destination availability is wrong.';
  end if;
  item := '{"productId":"int-fixture","variantId":"int-fixture","quantity":1}';
  cart := jsonb_build_array(item || '{"quantity":2}');
  lines := jsonb_build_array(item || '{"price":6000}');
  parts := jsonb_build_array(
    jsonb_build_object('band','int-small-1000','items',jsonb_build_array(item)),
    jsonb_build_object('band','int-medium-2000','items',jsonb_build_array(item)));
  quote := jsonb_build_object('band','multiple','parcels',parts,'policy',cfg->'shipping','freeDelivery',10000,'country','DE','internationalVersion','fixture');
  rid := gen_random_uuid();
  perform md_reserve_shipped_checkout(rid,'cs_test_international_fixture',false,cart,14165,lines,quote);
  select id into oid from md_orders where request_id=rid;
  if (select delivery from md_orders where id=oid) is distinct from 2165
     or (select delivery_country from md_orders where id=oid) is distinct from 'DE'
     or (select delivery_parcels from md_orders where id=oid) is distinct from parts then
    raise exception 'International postage, country, or split was lost.';
  end if;
  perform md_settle_checkout('cs_test_international_fixture',false,14165,'failed',null,null);
  oid := md_place_priced_order(gen_random_uuid(),'{}',cart,12000,lines,quote || '{"country":"GB","band":"small-parcel"}')->>'id';
  if (select delivery from md_orders where id=oid) is distinct from 0 then raise exception 'UK order lost the free delivery threshold.'; end if;
  begin
    perform md_place_priced_order(gen_random_uuid(),'{}',cart,14165,lines,quote || '{"internationalVersion":"old"}');
    raise exception 'A stale rate version was accepted.';
  exception when raise_exception then
    if sqlerrm <> 'International postage changed. Review your bag before paying.' then raise; end if;
  end;
end
$test$;

select 'International database checks passed' as verification;
rollback;
