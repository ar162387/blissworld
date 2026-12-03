begin;

alter table public.md_orders add column stripe_livemode boolean;

create table public.md_stripe_refunds (
  id text primary key,
  order_id text not null references public.md_orders(id),
  amount integer not null check (amount > 0),
  status text not null check (status in ('pending','requires_action','succeeded','failed','canceled')),
  created_at timestamptz not null
);
create index md_stripe_refunds_order on public.md_stripe_refunds(order_id);
alter table public.md_stripe_refunds enable row level security;
revoke all on public.md_stripe_refunds from public, anon, authenticated;
grant all on public.md_stripe_refunds to service_role;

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
          'subtotal', o.subtotal, 'delivery', o.delivery, 'total', o.total, 'sample', false,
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

-- Reuse the store's price/stock checks and inventory transaction.
create function public.md_reserve_checkout(
  attempt uuid, session_id text, live boolean, bag jsonb, amount integer, quote jsonb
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
  placed := md_place_order(attempt, '{"name":"","email":"","address":"","city":"","postcode":"","country":""}', bag, amount, quote);
  update md_orders set payment_status='pending', stripe_session_id=session_id, stripe_livemode=live
    where id=placed->>'id';
end;
$$;

create or replace function public.md_order_status(oid text, new_status text)
returns jsonb language plpgsql security invoker set search_path=public as $$
declare previous md_orders;
begin
  perform 1 from md_settings where id=true for update;
  select * into previous from md_orders where id=oid for update;
  if not found then raise exception 'Order not found.'; end if;
  if new_status not in ('Processing','Shipped','Delivered','Cancelled') then raise exception 'Invalid status.'; end if;
  if previous.status='Cancelled' and new_status<>'Cancelled' then raise exception 'Cancelled orders cannot be reopened.'; end if;
  if previous.stripe_session_id is not null and previous.status<>new_status then
    if previous.payment_status='pending' then
      raise exception 'Checkout is still awaiting payment.';
    end if;
    if new_status='Cancelled' and (previous.status<>'Processing' or previous.payment_status not in ('failed','refunded')) then
      raise exception 'Only an unshipped, fully refunded Stripe order can be cancelled.';
    end if;
    if new_status='Processing' or (new_status='Shipped' and previous.status<>'Processing') then
      raise exception 'Fulfilment status can only move forward.';
    end if;
    if previous.payment_status='refunded' and new_status<>'Cancelled' and previous.status='Processing' then
      raise exception 'A fully refunded order cannot be shipped.';
    end if;
  end if;
  if new_status='Cancelled' and previous.status<>'Cancelled' then
    update md_variants v set stock=v.stock+i.quantity from md_order_items i
      where i.order_id=oid and v.product_id=i.product_id and v.id=i.variant_id;
  end if;
  update md_orders set status=new_status where id=oid;
  update md_settings set revision=revision+1 where id=true;
  return md_snapshot(true);
end;
$$;

-- Only a Stripe-confirmed terminal state can release or complete a reservation.
create function public.md_settle_checkout(
  session_id text, live boolean, amount integer, outcome text, intent_id text, delivery_details jsonb
) returns void language plpgsql security invoker set search_path=public as $$
declare reserved md_orders;
begin
  perform 1 from md_settings where id=true for update;
  select * into reserved from md_orders where stripe_session_id=session_id for update;
  if not found then return; end if;
  if reserved.stripe_livemode is distinct from live or reserved.total is distinct from amount then
    raise exception 'Stripe checkout does not match its order.';
  end if;
  if reserved.payment_status<>'pending' then return; end if;
  if outcome='paid' then
    if intent_id is null or delivery_details is null then raise exception 'Payment or delivery details are missing.'; end if;
    update md_orders set payment_status='paid', stripe_payment_intent_id=intent_id, customer=delivery_details
      where id=reserved.id;
    update md_settings set revision=revision+1 where id=true;
  elsif outcome='failed' then
    update md_orders set payment_status='failed' where id=reserved.id;
    update md_variants v set stock=v.stock+i.quantity from md_order_items i
      where i.order_id=reserved.id and v.product_id=i.product_id and v.id=i.variant_id;
    update md_orders set status='Cancelled' where id=reserved.id;
    update md_settings set revision=revision+1 where id=true;
  end if;
end;
$$;

create function public.md_sync_refund(
  refund_id text, intent_id text, live boolean, refund_amount integer, refund_status text, created timestamptz
) returns void language plpgsql security invoker set search_path=public as $$
declare paid_order md_orders;
begin
  perform 1 from md_settings where id=true for update;
  select * into paid_order from md_orders where stripe_payment_intent_id=intent_id and stripe_livemode=live for update;
  if not found then return; end if;
  insert into md_stripe_refunds (id,order_id,amount,status,created_at)
    values(refund_id,paid_order.id,refund_amount,refund_status,created)
    on conflict (id) do update set status=excluded.status
      where md_stripe_refunds.status is distinct from excluded.status
        and (md_stripe_refunds.status in ('pending','requires_action')
          or excluded.status in ('succeeded','failed','canceled'));
  if not found then return; end if;
  update md_orders set payment_status=case
    when (select coalesce(sum(amount),0) from md_stripe_refunds where order_id=paid_order.id and status='succeeded') >= total
      then 'refunded' else 'paid' end
    where id=paid_order.id;
  update md_settings set revision=revision+1 where id=true;
end;
$$;

revoke all on function public.md_reserve_checkout(uuid,text,boolean,jsonb,integer,jsonb),
  public.md_settle_checkout(text,boolean,integer,text,text,jsonb),
  public.md_sync_refund(text,text,boolean,integer,text,timestamptz) from public, anon, authenticated;
grant execute on function public.md_reserve_checkout(uuid,text,boolean,jsonb,integer,jsonb),
  public.md_settle_checkout(text,boolean,integer,text,text,jsonb),
  public.md_sync_refund(text,text,boolean,integer,text,timestamptz) to service_role;

insert into md_migrations(name) values ('stripe_checkout') on conflict do nothing;
commit;
