begin;
-- All commerce tables are isolated from any existing application in this project.
create table if not exists public.md_settings(id boolean primary key default true check(id), value jsonb not null, revision bigint not null default 1);
create table if not exists public.md_admins(user_id uuid primary key references auth.users(id) on delete cascade);
create table if not exists public.md_categories(id text primary key, payload jsonb not null, position integer not null default 0);
create table if not exists public.md_products(id text primary key, category_id text not null references public.md_categories(id), payload jsonb not null, position integer not null default 0);
create index if not exists md_products_category on public.md_products(category_id);
create table if not exists public.md_variants(product_id text not null references public.md_products(id) on delete cascade, id text not null, attributes jsonb not null, sku text not null, price integer not null check(price>=0), sale_price integer check(sale_price>=0 and sale_price<price), stock integer not null check(stock>=0), enabled boolean not null, gallery jsonb not null default '[]', option_id text, primary key(product_id,id), unique(product_id,attributes) deferrable initially deferred);
create table if not exists public.md_discounts(id text primary key, payload jsonb not null);
create table if not exists public.md_discount_products(discount_id text references public.md_discounts(id) on delete cascade, product_id text references public.md_products(id) on delete cascade, primary key(discount_id,product_id));
create table if not exists public.md_media(id text primary key, public_id text not null unique, url text not null check(url like 'https://res.cloudinary.com/bvtfk8xc/%'), created_at timestamptz not null default now());
create table if not exists public.md_orders(id text primary key, request_id uuid not null unique, created_at timestamptz not null default now(), status text not null default 'Processing' check(status in ('Processing','Shipped','Delivered','Cancelled')), customer jsonb not null, subtotal integer not null check(subtotal>=0), delivery integer not null check(delivery>=0), total integer not null check(total=subtotal+delivery));
create table if not exists public.md_order_items(order_id text references public.md_orders(id) on delete cascade, position integer not null, product_id text not null, variant_id text not null, quantity integer not null check(quantity>0), unit_price integer not null check(unit_price>=0), snapshot jsonb not null, primary key(order_id,position));
create index if not exists md_orders_created on public.md_orders(created_at desc);
create index if not exists md_order_items_variant on public.md_order_items(product_id,variant_id);
create table if not exists public.md_rate_limits(key text primary key, started timestamptz not null, attempts integer not null);
create table if not exists public.md_migrations(name text primary key, applied_at timestamptz not null default now());
-- No anonymous/authenticated direct reads or writes: the server checks owner sessions.
do $$declare t text; begin foreach t in array array['md_settings','md_admins','md_categories','md_products','md_variants','md_discounts','md_discount_products','md_media','md_orders','md_order_items','md_rate_limits','md_migrations'] loop execute format('alter table public.%I enable row level security',t);execute format('revoke all on public.%I from anon, authenticated',t);execute format('grant all on public.%I to service_role',t);end loop;end$$;
create or replace function public.md_snapshot(include_private boolean default false) returns jsonb language sql security invoker set search_path=public as $$
 select jsonb_build_object('revision',s.revision,'data',jsonb_build_object('version',2,'catalogue',jsonb_build_object('version',1,'currency','GBP','categories',coalesce((select jsonb_agg(c.payload order by c.position) from md_categories c where include_private or not coalesce((c.payload->>'archived')::boolean,false)),'[]'::jsonb),'products',coalesce((select jsonb_agg(p.payload||jsonb_build_object('combinations',coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id',v.id,'values',v.attributes,'sku',v.sku,'price',v.price,'salePrice',v.sale_price,'stock',v.stock,'enabled',v.enabled,'gallery',v.gallery,'optionId',v.option_id))) from md_variants v where v.product_id=p.id),'[]'::jsonb)) order by p.position) from md_products p join md_categories c on c.id=p.category_id where include_private or (coalesce((p.payload->>'published')::boolean,false) and not coalesce((p.payload->>'archived')::boolean,false) and not coalesce((c.payload->>'archived')::boolean,false))),'[]'::jsonb)),'discounts',coalesce((select jsonb_agg(payload) from md_discounts),'[]'::jsonb),'settings',s.value,'cart','[]'::jsonb,'orders',case when include_private then coalesce((select jsonb_agg(jsonb_build_object('id',o.id,'created',o.created_at,'status',o.status,'customer',o.customer,'subtotal',o.subtotal,'delivery',o.delivery,'total',o.total,'sample',false,'lines',coalesce((select jsonb_agg(i.snapshot order by i.position) from md_order_items i where i.order_id=o.id),'[]'::jsonb)) order by o.created_at desc) from md_orders o),'[]'::jsonb) else '[]'::jsonb end)) from md_settings s where id=true;
$$;
create or replace function public.md_save_state(input jsonb, expected_revision bigint) returns jsonb language plpgsql security invoker set search_path=public as $$
declare rev bigint; c jsonb; p jsonb; v jsonb; d jsonb; n integer:=0;
begin
 select revision into rev from md_settings where id=true for update;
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
 delete from md_discount_products;delete from md_discounts;
 for d in select value from jsonb_array_elements(input->'discounts') loop
 insert into md_discounts values(d->>'id',d);
 if d->>'target'='products' then insert into md_discount_products select d->>'id',jsonb_array_elements_text(d->'products');end if;
 end loop;
 update md_settings set value=input->'settings',revision=rev+1 where id=true;
 return md_snapshot(true);
end$$;
create or replace function public.md_price(pid text,vid text) returns integer language sql security invoker set search_path=public as $$
 select greatest(0,least(v.price,coalesce(v.sale_price,v.price),coalesce((select min(case when d.payload->>'kind'='percent' then round(v.price*(1-(d.payload->>'value')::numeric/100)) else v.price-(d.payload->>'value')::numeric end) from md_discounts d join md_products p on p.id=v.product_id where coalesce((d.payload->>'enabled')::boolean,false) and ((d.payload->>'target'='category' and d.payload->>'category'=p.category_id) or (d.payload->>'target'='products' and exists(select 1 from md_discount_products x where x.discount_id=d.id and x.product_id=p.id)))),v.price)))::integer from md_variants v where v.product_id=pid and v.id=vid;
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
 snap:=jsonb_build_object('productId',p.id,'variantId',v.id,'quantity',qty,'name',p.payload->>'name','attributes',(select string_agg(value,' / ' order by key) from jsonb_each_text(v.attributes)),'sku',v.sku,'categoryId',c.id,'categoryName',c.payload->>'name','image',coalesce(v.gallery->>0,p.payload->>'image'),'price',price,'original',v.price);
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
create or replace function public.md_order_status(oid text, new_status text) returns jsonb language plpgsql security invoker set search_path=public as $$
declare previous text;begin
 perform 1 from md_settings where id=true for update;
 select status into previous from md_orders where id=oid for update;
 if previous is null then raise exception 'Order not found.';end if;
 if new_status not in ('Processing','Shipped','Delivered','Cancelled') then raise exception 'Invalid status.';end if;
 if previous='Cancelled' and new_status<>'Cancelled' then raise exception 'Cancelled orders cannot be reopened.';end if;
 if new_status='Cancelled' and previous<>'Cancelled' then update md_variants v set stock=v.stock+i.quantity from md_order_items i where i.order_id=oid and v.product_id=i.product_id and v.id=i.variant_id;end if;
 update md_orders set status=new_status where id=oid;
 update md_settings set revision=revision+1 where id=true;
 return md_snapshot(true);
end$$;
create or replace function public.md_throttle(bucket text, max_attempts integer, seconds integer) returns boolean language plpgsql security invoker set search_path=public as $$
declare n integer;begin
 delete from md_rate_limits where started<now()-interval '1 day';
 insert into md_rate_limits values(bucket,now(),1) on conflict(key) do update set attempts=case when md_rate_limits.started<now()-make_interval(secs=>seconds) then 1 else md_rate_limits.attempts+1 end,started=case when md_rate_limits.started<now()-make_interval(secs=>seconds) then now() else md_rate_limits.started end returning attempts into n;
 return n<=max_attempts;
end$$;
revoke all on function public.md_snapshot(boolean), public.md_save_state(jsonb,bigint),public.md_price(text,text),public.md_place_order(uuid,jsonb,jsonb,integer,jsonb),public.md_order_status(text,text),public.md_throttle(text,integer,integer) from public,anon,authenticated;
grant execute on function public.md_snapshot(boolean), public.md_save_state(jsonb,bigint),public.md_price(text,text),public.md_place_order(uuid,jsonb,jsonb,integer,jsonb),public.md_order_status(text,text),public.md_throttle(text,integer,integer) to service_role;
insert into md_migrations(name) values('20261104182257_marv_deluxe_commerce') on conflict do nothing;
commit;
-- Integration-ready inventory history and durable events; no third-party channel is activated.
begin;
create table if not exists public.md_inventory_movements(id bigint generated always as identity primary key, product_id text not null, variant_id text not null, delta integer not null, stock_after integer not null check(stock_after>=0), reason text not null, created_at timestamptz not null default now());
create table if not exists public.md_channel_listings(channel text not null check(channel in ('ebay','shopify')), external_id text not null, product_id text not null, variant_id text not null, sync_status text not null default 'pending', last_synced_at timestamptz, primary key(channel,external_id), foreign key(product_id,variant_id) references public.md_variants(product_id,id));
create table if not exists public.md_outbox(id uuid primary key default gen_random_uuid(), kind text not null, payload jsonb not null, created_at timestamptz not null default now(), processed_at timestamptz, attempts integer not null default 0, last_error text);
create index if not exists md_outbox_pending on md_outbox(created_at) where processed_at is null;
alter table public.md_orders add column if not exists source text not null default 'storefront';
alter table public.md_orders add column if not exists payment_status text not null default 'unpaid' check(payment_status in ('unpaid','pending','paid','failed','refunded'));
alter table public.md_orders add column if not exists stripe_session_id text unique;
alter table public.md_orders add column if not exists stripe_payment_intent_id text unique;
create table if not exists public.md_payment_events(provider text not null, event_id text not null, received_at timestamptz not null default now(), primary key(provider,event_id));
do $$declare t text;begin foreach t in array array['md_inventory_movements','md_channel_listings','md_outbox','md_payment_events'] loop execute format('alter table public.%I enable row level security',t);execute format('revoke all on public.%I from anon,authenticated',t);execute format('grant all on public.%I to service_role',t);end loop;end$$;
grant usage,select on sequence public.md_inventory_movements_id_seq to service_role;
create or replace function public.md_stock_event() returns trigger language plpgsql security invoker set search_path=public as $$
begin
 if tg_op='INSERT' or new.stock<>old.stock then
 insert into md_inventory_movements(product_id,variant_id,delta,stock_after,reason) values(new.product_id,new.id,new.stock-case when tg_op='INSERT' then 0 else old.stock end,new.stock,case when tg_op='INSERT' then 'initial' else 'stock_change' end);
 insert into md_outbox(kind,payload) values('inventory.changed',jsonb_build_object('productId',new.product_id,'variantId',new.id,'stock',new.stock));
 end if;return new;
end$$;
drop trigger if exists md_stock_event on public.md_variants;
create trigger md_stock_event after insert or update of stock on public.md_variants for each row execute function public.md_stock_event();
revoke all on function public.md_stock_event() from public,anon,authenticated;
grant execute on function public.md_stock_event() to service_role;
commit;
