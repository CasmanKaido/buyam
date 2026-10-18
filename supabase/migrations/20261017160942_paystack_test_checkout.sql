begin;
create table public.paystack_test_payments (
 reference text primary key check(reference ~ '^buyam-[a-f0-9-]{36}$'),
 order_id uuid not null references public.orders(id), customer_id uuid not null references auth.users(id),
 quote_revision integer not null,amount_minor bigint not null check(amount_minor>0),currency text not null check(currency='NGN'),email text not null,
 status text not null default 'initializing' check(status in ('initializing','pending','success','failed','review_required')),
 authorization_url text,provider_id text unique,provider_status text,verified_at timestamptz,created_at timestamptz not null default now()
);
create unique index paystack_test_active on public.paystack_test_payments(order_id,quote_revision) where status in ('initializing','pending');
create index paystack_test_customer on public.paystack_test_payments(customer_id,created_at desc);
alter table public.paystack_test_payments enable row level security;
revoke all on public.paystack_test_payments from anon,authenticated;
grant all on public.paystack_test_payments to service_role;
create function public.reserve_paystack_test(target_order uuid,actor uuid,expected_version integer,expected_revision integer,new_reference text)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare o public.orders;q public.quotes;p public.paystack_test_payments;begin
 perform 1 from public.workflow_settings where id=true for update;
 select * into o from public.orders where id=target_order;
 if not found or o.customer_id<>actor then raise exception 'Order not found';end if;
 select * into q from public.quotes where id=o.quote_id for update;
 select * into o from public.orders where id=target_order for update;
 if o.version<>expected_version or q.accepted_revision<>expected_revision or (o.document->>'quote_revision')::integer<>expected_revision then raise sqlstate 'PT409' using message='Order changed';end if;
 if q.status<>'accepted' or o.document->>'stage'<>'awaiting_payment' or o.document->>'payment'<>'not_started' or q.total_minor<>(o.document->>'total_minor')::bigint
 or o.document->>'issue' is not null or exists(select 1 from jsonb_array_elements(coalesce(o.document->'cancellations','[]')) c where c->>'status'='pending') then raise exception 'Order is not ready for checkout';end if;
 select * into p from public.paystack_test_payments where order_id=o.id and quote_revision=expected_revision and status in ('initializing','pending','success','review_required') order by case status when 'success' then 0 when 'review_required' then 1 else 2 end,created_at desc limit 1;
 if found then return jsonb_build_object('payment',to_jsonb(p),'created',false);end if;
 insert into public.paystack_test_payments(reference,order_id,customer_id,quote_revision,amount_minor,currency,email)
 values(new_reference,o.id,actor,expected_revision,q.total_minor,'NGN',q.email) returning * into p;
 return jsonb_build_object('payment',to_jsonb(p),'created',true);
end;$$;
create function public.finish_paystack_test(proof jsonb) returns public.paystack_test_payments
language plpgsql security invoker set search_path='' as $$
declare p public.paystack_test_payments;o public.orders;q public.quotes;next_status text;begin
 perform 1 from public.workflow_settings where id=true for update;
 select * into p from public.paystack_test_payments where reference=proof->>'reference' for update;
 if not found then raise exception 'Payment not found';end if;
 if proof->>'domain' is distinct from 'test' then raise exception 'Only sandbox results are accepted';end if;
 if p.status='success' or p.status='review_required' then return p;end if;
 if (proof->>'amount')::bigint is distinct from p.amount_minor or proof->>'currency' is distinct from p.currency or lower(proof->>'email') is distinct from lower(p.email) then next_status:='review_required';
 elsif proof->>'status'='success' then
  select * into o from public.orders where id=p.order_id;
  select * into q from public.quotes where id=o.quote_id;
  if q.status<>'accepted' or q.accepted_revision<>p.quote_revision or q.total_minor<>p.amount_minor or o.document->>'stage'<>'awaiting_payment' or (o.document->>'quote_revision')::integer<>p.quote_revision
   or exists(select 1 from jsonb_array_elements(coalesce(o.document->'cancellations','[]')) c where c->>'status'='pending') then next_status:='review_required';else next_status:='success';end if;
 elsif proof->>'status' in ('failed','abandoned','reversed') then next_status:='failed';else next_status:='pending';end if;
 update public.paystack_test_payments set status=next_status,provider_status=proof->>'status',provider_id=proof->>'id',verified_at=now() where reference=p.reference returning * into p;
 -- Sandbox receipts never mark a live order paid or start purchasing.
 return p;
end;$$;
revoke all on function public.reserve_paystack_test(uuid,uuid,integer,integer,text),public.finish_paystack_test(jsonb) from public,anon,authenticated;
grant execute on function public.reserve_paystack_test(uuid,uuid,integer,integer,text),public.finish_paystack_test(jsonb) to service_role;
commit;
