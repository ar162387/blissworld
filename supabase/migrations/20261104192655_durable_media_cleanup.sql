begin;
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
 insert into md_products values(p->>'slug',p->>'category',p-'combinations',n) on conflict(id) do update set category_id=excluded.category_id,payload=excluded.payload,position=excluded.position;n:=n+1;
 for v in select value from jsonb_array_elements(p->'combinations') loop
 insert into md_variants values(p->>'slug',v->>'id',v->'values',v->>'sku',(v->>'price')::integer,(v->>'salePrice')::integer,(v->>'stock')::integer,(v->>'enabled')::boolean,v->'gallery',v->>'optionId') on conflict(product_id,id) do update set attributes=excluded.attributes,sku=excluded.sku,price=excluded.price,sale_price=excluded.sale_price,stock=excluded.stock,enabled=excluded.enabled,gallery=excluded.gallery,option_id=excluded.option_id;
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

insert into md_migrations(name) values('durable_media_cleanup') on conflict do nothing;
commit;
