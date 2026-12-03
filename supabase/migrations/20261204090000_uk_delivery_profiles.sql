begin;

alter table public.md_orders add column delivery_service text;

create table public.md_delivery_requests (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  email text not null,
  postcode text not null,
  basket jsonb not null,
  subtotal integer not null check (subtotal >= 0),
  resolved boolean not null default false
);
alter table public.md_delivery_requests enable row level security;
revoke all on public.md_delivery_requests from public, anon, authenticated;
grant all on public.md_delivery_requests to service_role;

create function public.md_place_priced_order(request_id uuid, customer jsonb, cart jsonb, expected_total integer, expected_lines jsonb, shipping_quote jsonb) returns jsonb language plpgsql security invoker set search_path=public as $$
declare cfg jsonb; existing text; oid text; l jsonb; v md_variants; p md_products; c md_categories; price integer; qty integer; subtotal integer:=0; delivery integer; n integer:=0; snap jsonb; items jsonb:='[]';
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
   select case when cfg->>'freeDelivery' is not null and subtotal>=(cfg->>'freeDelivery')::integer then 0
               else (band->>'price')::integer end into delivery
   from jsonb_array_elements(cfg->'shipping'->'bands') band
   where band->>'id'=shipping_quote->>'band';
   if delivery is null then raise exception 'Delivery option is unavailable.'; end if;
 end if;
 if subtotal+delivery<>expected_total then raise exception 'Order total changed. Review your bag before ordering.';end if;
 oid:='MD-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,12));
 insert into md_orders(id,request_id,customer,subtotal,delivery,total,delivery_service)
 values(oid,request_id,customer,subtotal,delivery,subtotal+delivery,shipping_quote->>'band');
 for l in select value from jsonb_array_elements(items) loop
 insert into md_order_items values(oid,n,l->>'productId',l->>'variantId',(l->>'quantity')::integer,(l->>'price')::integer,l);n:=n+1;
 update md_variants set stock=stock-(l->>'quantity')::integer where product_id=l->>'productId' and id=l->>'variantId';
 end loop;
 update md_settings set revision=revision+1 where id=true;
 return jsonb_build_object('id',oid);
end$$;

create or replace function public.md_place_order(request_id uuid, customer jsonb, cart jsonb, expected_total integer, expected_lines jsonb)
returns jsonb language sql security invoker set search_path=public as $$
  select md_place_priced_order(request_id, customer, cart, expected_total, expected_lines, null)
$$;

create function public.md_reserve_shipped_checkout(
  attempt uuid, session_id text, live boolean, bag jsonb, amount integer, quote jsonb, shipping_quote jsonb
) returns void language plpgsql security invoker set search_path=public as $$
declare
  existing md_orders;
  placed jsonb;
begin
  perform 1 from md_settings where id=true for update;
  select * into existing from md_orders where request_id=attempt;
  if found then
    if existing.stripe_session_id is distinct from session_id or existing.stripe_livemode is distinct from live then
      raise exception 'Checkout attempt is already in use.';
    end if;
    return;
  end if;
  placed := md_place_priced_order(attempt, '{"name":"","email":"","address":"","city":"","postcode":"","country":""}', bag, amount, quote, shipping_quote);
  update md_orders set payment_status='pending', stripe_session_id=session_id, stripe_livemode=live
    where id=placed->>'id';
end;
$$;

revoke execute on function public.md_place_priced_order(uuid,jsonb,jsonb,integer,jsonb,jsonb) from public, anon, authenticated;
revoke execute on function public.md_reserve_shipped_checkout(uuid,text,boolean,jsonb,integer,jsonb,jsonb) from public, anon, authenticated;
grant execute on function public.md_place_priced_order(uuid,jsonb,jsonb,integer,jsonb,jsonb) to service_role;
grant execute on function public.md_reserve_shipped_checkout(uuid,text,boolean,jsonb,integer,jsonb,jsonb) to service_role;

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
          'subtotal', o.subtotal, 'delivery', o.delivery, 'deliveryService', o.delivery_service, 'total', o.total, 'sample', false,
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

insert into md_migrations(name) values ('uk_delivery_profiles') on conflict do nothing;

commit;
