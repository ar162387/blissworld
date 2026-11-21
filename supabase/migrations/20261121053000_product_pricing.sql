begin;

-- Prices belong to products. Variations retain their identity, availability and photos.
create or replace function public.md_snapshot(include_private boolean default false) returns jsonb language sql security invoker set search_path=public as $$
 select jsonb_build_object('revision',s.revision,'data',jsonb_build_object('version',2,'catalogue',jsonb_build_object('version',1,'currency','GBP','categories',coalesce((select jsonb_agg(c.payload order by c.position) from md_categories c where include_private or not coalesce((c.payload->>'archived')::boolean,false)),'[]'::jsonb),'products',coalesce((select jsonb_agg(p.payload||jsonb_build_object('combinations',coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id',v.id,'values',v.attributes,'sku',v.sku,'stock',v.stock,'enabled',v.enabled,'gallery',v.gallery,'optionId',v.option_id))) from md_variants v where v.product_id=p.id),'[]'::jsonb)) order by p.position) from md_products p join md_categories c on c.id=p.category_id where include_private or (coalesce((p.payload->>'published')::boolean,false) and not coalesce((p.payload->>'archived')::boolean,false) and not coalesce((c.payload->>'archived')::boolean,false))),'[]'::jsonb)),'discounts',coalesce((select jsonb_agg(payload) from md_discounts),'[]'::jsonb),'settings',s.value,'cart','[]'::jsonb,'orders',case when include_private then coalesce((select jsonb_agg(jsonb_build_object('id',o.id,'created',o.created_at,'status',o.status,'customer',o.customer,'subtotal',o.subtotal,'delivery',o.delivery,'total',o.total,'sample',false,'lines',coalesce((select jsonb_agg(i.snapshot order by i.position) from md_order_items i where i.order_id=o.id),'[]'::jsonb)) order by o.created_at desc) from md_orders o),'[]'::jsonb) else '[]'::jsonb end)) from md_settings s where id=true;
$$;

create or replace function public.md_save_state(input jsonb, expected_revision bigint) returns jsonb language plpgsql security invoker set search_path=public as $$
#variable_conflict use_column
declare rev bigint; c jsonb; p jsonb; v jsonb; d jsonb; n integer:=0; previous_catalogue text; current_catalogue text;
begin
 select revision into rev from md_settings where id=true for update;
 select (md_snapshot(true)->'data'->'catalogue')::text into previous_catalogue;
 if rev is distinct from expected_revision then raise exception 'The store changed in another session. Refresh before saving.';end if;
 if exists(select 1 from md_order_items i join md_orders o on o.id=i.order_id where o.status<>'Cancelled' and not exists(select 1 from jsonb_array_elements(input->'catalogue'->'products') p, jsonb_array_elements(p->'combinations') v where p->>'slug'=i.product_id and v->>'id'=i.variant_id)) then raise exception 'An existing order uses this variation. Disable it instead of removing it.';end if;
 for c in select value from jsonb_array_elements(input->'catalogue'->'categories') loop insert into md_categories values(c->>'id',c,n) on conflict(id) do update set payload=excluded.payload,position=excluded.position;n:=n+1;end loop;
 n:=0;
 for p in select value from jsonb_array_elements(input->'catalogue'->'products') loop
 insert into md_products values(p->>'slug',p->>'category',p-'combinations'-'salePrice',n) on conflict(id) do update set category_id=excluded.category_id,payload=excluded.payload,position=excluded.position;n:=n+1;
 for v in select value from jsonb_array_elements(p->'combinations') loop
 insert into md_variants (product_id,id,attributes,sku,stock,enabled,gallery,option_id)
 values(p->>'slug',v->>'id',v->'values',v->>'sku',(v->>'stock')::integer,(v->>'enabled')::boolean,v->'gallery',v->>'optionId')
 on conflict(product_id,id) do update set attributes=excluded.attributes,sku=excluded.sku,stock=excluded.stock,enabled=excluded.enabled,gallery=excluded.gallery,option_id=excluded.option_id;
 end loop;
 end loop;
 delete from md_variants x where not exists(select 1 from jsonb_array_elements(input->'catalogue'->'products') p,jsonb_array_elements(p->'combinations') v where p->>'slug'=x.product_id and v->>'id'=x.id);
 delete from md_products x where not exists(select 1 from jsonb_array_elements(input->'catalogue'->'products') p where p->>'slug'=x.id);
 delete from md_categories x where not exists(select 1 from jsonb_array_elements(input->'catalogue'->'categories') c where c->>'id'=x.id);
 delete from md_discount_products where discount_id is not null;delete from md_discounts where id is not null;
 for d in select value from jsonb_array_elements(input->'discounts') loop
 insert into md_discounts values(d->>'id',d);
 if d->>'target'='products' then insert into md_discount_products select d->>'id',jsonb_array_elements_text(d->'products');end if;
 end loop;
 update md_settings set value=input->'settings',revision=rev+1 where id=true;
 select (md_snapshot(true)->'data'->'catalogue')::text into current_catalogue;
 -- Queue cleanup in the same transaction as the catalogue change. Shared references survive.
 insert into md_outbox(kind,payload)
 select 'media.delete', jsonb_build_object('id',m.id,'public_id',m.public_id,'url',m.url)
 from md_media m where strpos(previous_catalogue,m.url)>0 and strpos(current_catalogue,m.url)=0
 and not exists(select 1 from md_outbox j where j.kind='media.delete' and j.processed_at is null and j.payload->>'id'=m.id);
 insert into md_outbox(kind,payload) values('catalogue.changed',jsonb_build_object('revision',rev+1));
 return md_snapshot(true);
end$$;

create or replace function public.md_price(pid text, vid text)
returns integer
language sql
security invoker
set search_path = public
as $$
  select greatest(0, least(
    (p.payload->>'price')::integer,
    coalesce((
      select min(
        case when d.payload->>'kind' = 'percent'
          then round((p.payload->>'price')::integer * (1 - (d.payload->>'value')::numeric / 100))
          else (p.payload->>'price')::integer - (d.payload->>'value')::numeric
        end
      )
      from md_discounts d
      where coalesce((d.payload->>'enabled')::boolean, false)
        and (
          (d.payload->>'target' = 'all' and not coalesce((p.payload->>'concept')::boolean, false))
          or (d.payload->>'target' = 'category' and d.payload->>'category' = p.category_id)
          or (
            d.payload->>'target' = 'products'
            and exists (
              select 1 from md_discount_products x
              where x.discount_id = d.id and x.product_id = p.id
            )
          )
        )
    ), (p.payload->>'price')::integer)
  ))::integer
  from md_variants v
  join md_products p on p.id = v.product_id
  where v.product_id = pid and v.id = vid;
$$;

create or replace function public.md_place_order(request_id uuid, customer jsonb, cart jsonb, expected_total integer, expected_lines jsonb) returns jsonb language plpgsql security invoker set search_path=public as $$
declare cfg jsonb; existing text; oid text; l jsonb; v md_variants; p md_products; c md_categories; price integer; qty integer; subtotal integer:=0; delivery integer; n integer:=0; snap jsonb; items jsonb:='[]';
begin
 select value into cfg from md_settings where id=true for update;
 select id into existing from md_orders o where o.request_id=md_place_order.request_id;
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
 delivery:=case when cfg->>'freeDelivery' is not null and subtotal>=(cfg->>'freeDelivery')::integer then 0 else (cfg->>'delivery')::integer end;
 if subtotal+delivery<>expected_total then raise exception 'Order total changed. Review your bag before ordering.';end if;
 oid:='MD-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,12));
 insert into md_orders(id,request_id,customer,subtotal,delivery,total) values(oid,request_id,customer,subtotal,delivery,subtotal+delivery);
 for l in select value from jsonb_array_elements(items) loop
 insert into md_order_items values(oid,n,l->>'productId',l->>'variantId',(l->>'quantity')::integer,(l->>'price')::integer,l);n:=n+1;
 update md_variants set stock=stock-(l->>'quantity')::integer where product_id=l->>'productId' and id=l->>'variantId';
 end loop;
 update md_settings set revision=revision+1 where id=true;
 return jsonb_build_object('id',oid);
end$$;

alter table public.md_variants drop column sale_price, drop column price;
update public.md_products set payload = payload - 'salePrice' where payload ? 'salePrice';

insert into md_migrations(name) values ('product_pricing') on conflict do nothing;

commit;
