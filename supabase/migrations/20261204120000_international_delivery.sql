begin;

alter table public.md_orders add column delivery_country text;
alter table public.md_delivery_requests add column country text not null default 'GB';

create function public.md_international_postage(policy jsonb, country text)
returns jsonb language sql stable security invoker set search_path=public as $$
  with destination as (
    select policy->'countries'->country as value
  ), formats(code, max_weights) as (
    values ('letter', array[100,250,500,750]),
           ('small', array[250,500,750,1000,1250,1500,2000]),
           ('medium', array[1000,2000,3000,4000,5000,7500,10000,15000,20000])
  )
  select coalesce(jsonb_agg(jsonb_build_object('id', 'int-'||code||'-'||grams,
    'price', (policy->code->(value->>code)->((ordinality-1)::integer))::integer)), '[]'::jsonb)
  from destination cross join formats cross join lateral unnest(max_weights) with ordinality as w(grams, ordinality)
  where value is not null and not coalesce((value->>'review')::boolean,false) and not coalesce((value->>'paused')::boolean,false)
    and (code <> 'medium' or grams <= coalesce((value->>'maxMedium')::integer,20000))
    and (policy->code->(value->>code)->((ordinality-1)::integer))::integer > 0
$$;

revoke execute on function public.md_international_postage(jsonb,text) from public, anon, authenticated;
grant execute on function public.md_international_postage(jsonb,text) to service_role;

create or replace function public.md_place_priced_order(request_id uuid, customer jsonb, cart jsonb, expected_total integer, expected_lines jsonb, shipping_quote jsonb) returns jsonb language plpgsql security invoker set search_path=public as $$
declare cfg jsonb; existing text; oid text; l jsonb; v md_variants; p md_products; c md_categories; price integer; qty integer; subtotal integer:=0; delivery integer; n integer:=0; snap jsonb; items jsonb:='[]'; parcels jsonb; postage integer; quoted_country text; bands jsonb;
begin
 select value into cfg from md_settings where id=true for update;
 select id into existing from md_orders o where o.request_id=md_place_priced_order.request_id;
 if existing is not null then return jsonb_build_object('id',existing);end if;
 if jsonb_array_length(cart) not between 1 and 50 or jsonb_array_length(cart)<>(select count(distinct (x->>'productId',x->>'variantId')) from jsonb_array_elements(cart)x) then raise exception 'Invalid shopping bag.';end if;
 for l in select value from jsonb_array_elements(cart) loop
 qty:=(l->>'quantity')::integer;
 select * into v from md_variants where product_id=l->>'productId' and id=l->>'variantId';
 select * into p from md_products where id=v.product_id;select * into c from md_categories where id=p.category_id;
 if v.id is null or qty not between 1 and 99 or v.stock<qty or not v.enabled or not coalesce((p.payload->>'published')::boolean,false) or coalesce((p.payload->>'archived')::boolean,false) or coalesce((p.payload->>'concept')::boolean,false) or coalesce((c.payload->>'archived')::boolean,false) then raise exception 'An item is no longer available in the requested quantity. Review your bag.';end if;
 price:=md_price(p.id,v.id);
 if not exists(select 1 from jsonb_array_elements(expected_lines)x where x->>'productId'=p.id and x->>'variantId'=v.id and (x->>'price')::integer=price) then raise exception 'Prices changed. Review your bag before ordering.';end if;
 snap:=jsonb_build_object('productId',p.id,'variantId',v.id,'quantity',qty,'name',p.payload->>'name','attributes',coalesce((select string_agg(value,' / ' order by key) from jsonb_each_text(v.attributes)),'Default'),'sku',v.sku,'categoryId',c.id,'categoryName',c.payload->>'name','image',coalesce(v.gallery->>0,p.payload->>'image'),'price',price,'original',(p.payload->>'price')::integer);
 items:=items||jsonb_build_array(snap);subtotal:=subtotal+price*qty;
 end loop;
 if shipping_quote is null then
   if coalesce((cfg->'shipping'->>'enabled')::boolean, false) then raise exception 'Delivery changed. Review your bag before paying.'; end if;
   delivery:=case when cfg->>'freeDelivery' is not null and subtotal>=(cfg->>'freeDelivery')::integer then 0 else (cfg->>'delivery')::integer end;
 else
   if cfg->'shipping' is distinct from shipping_quote->'policy'
      or cfg->'freeDelivery' is distinct from shipping_quote->'freeDelivery'
      or not coalesce((cfg->'shipping'->>'enabled')::boolean, false) then
     raise exception 'Delivery changed. Review your bag before paying.';
   end if;
   quoted_country := coalesce(shipping_quote->>'country','GB');
   bands := cfg->'shipping'->'bands';
   if quoted_country <> 'GB' then
     if cfg->'internationalShipping'->>'version' is distinct from shipping_quote->>'internationalVersion' then
       raise exception 'International postage changed. Review your bag before paying.';
     end if;
     bands := md_international_postage(cfg->'internationalShipping', quoted_country);
   end if;
   if shipping_quote->>'band' = 'multiple' then
     parcels := shipping_quote->'parcels';
     postage := md_split_postage(bands, cart, parcels);
   else
     select (band->>'price')::integer into postage from jsonb_array_elements(bands) band
       where band->>'id'=shipping_quote->>'band';
     if postage is null then raise exception 'Delivery option is unavailable.'; end if;
   end if;
   delivery := case when quoted_country='GB' and cfg->>'freeDelivery' is not null and subtotal>=(cfg->>'freeDelivery')::integer
     then 0 else postage end;
 end if;
 if subtotal+delivery<>expected_total then raise exception 'Order total changed. Review your bag before ordering.';end if;
 oid:='MD-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,12));
 insert into md_orders(id,request_id,customer,subtotal,delivery,total,delivery_service,delivery_parcels,delivery_country)
 values(oid,request_id,customer,subtotal,delivery,subtotal+delivery,shipping_quote->>'band',parcels,quoted_country);
 for l in select value from jsonb_array_elements(items) loop
 insert into md_order_items values(oid,n,l->>'productId',l->>'variantId',(l->>'quantity')::integer,(l->>'price')::integer,l);n:=n+1;
 update md_variants set stock=stock-(l->>'quantity')::integer where product_id=l->>'productId' and id=l->>'variantId';
 end loop;
 update md_settings set revision=revision+1 where id=true;
 return jsonb_build_object('id',oid);
end$$;

create or replace function public.md_snapshot(include_private boolean default false)
returns jsonb language sql security invoker set search_path=public as $$
  select jsonb_build_object(
    'revision', s.revision,
    'data', jsonb_build_object(
      'version', 2,
      'catalogue', jsonb_build_object(
        'version', 1,
        'currency', 'GBP',
        'categories', coalesce((
          select jsonb_agg(c.payload order by c.position) from md_categories c
          where include_private or not coalesce((c.payload->>'archived')::boolean,false)
        ), '[]'::jsonb),
        'products', coalesce((
          select jsonb_agg(p.payload || jsonb_build_object(
            'combinations', coalesce((
              select jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
                'id', v.id, 'values', v.attributes, 'sku', v.sku, 'stock', v.stock,
                'enabled', v.enabled, 'gallery', v.gallery, 'optionId', v.option_id
              ))) from md_variants v where v.product_id=p.id
            ), '[]'::jsonb)
          ) order by p.position)
          from md_products p join md_categories c on c.id=p.category_id
          where include_private or (
            coalesce((p.payload->>'published')::boolean,false)
            and not coalesce((p.payload->>'archived')::boolean,false)
            and not coalesce((c.payload->>'archived')::boolean,false)
          )
        ), '[]'::jsonb)
      ),
      'discounts', coalesce((select jsonb_agg(payload) from md_discounts), '[]'::jsonb),
      'settings', s.value,
      'cart', '[]'::jsonb,
      'orders', case when include_private then coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', o.id, 'created', o.created_at, 'status', o.status, 'customer', o.customer,
          'subtotal', o.subtotal, 'delivery', o.delivery, 'deliveryService', o.delivery_service, 'deliveryParcels', o.delivery_parcels, 'deliveryCountry', o.delivery_country, 'total', o.total, 'sample', false,
          'paymentStatus', o.payment_status, 'paymentId', o.stripe_payment_intent_id,
          'paymentLive', o.stripe_livemode,
          'lines', coalesce((
            select jsonb_agg(i.snapshot order by i.position)
            from md_order_items i where i.order_id=o.id
          ), '[]'::jsonb),
          'refunds', coalesce((
            select jsonb_agg(jsonb_build_object('id', r.id, 'amount', r.amount, 'status', r.status)
              order by r.created_at desc)
            from md_stripe_refunds r where r.order_id=o.id
          ), '[]'::jsonb)
        ) order by o.created_at desc)
        from md_orders o
      ), '[]'::jsonb) else '[]'::jsonb end
    )
  ) from md_settings s where id=true;
$$;

insert into md_migrations(name) values ('international_delivery') on conflict do nothing;

commit;
