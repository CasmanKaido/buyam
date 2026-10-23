begin;
-- Full sandbox refunds only. Reservation is a durable one-shot dispatch boundary.
-- 'uncertain' does NOT mean failed and must never authorize another provider POST.
create table public.paystack_test_refunds (
 id uuid primary key,run_id uuid not null unique references public.test_order_runs(id),
 payment_reference text not null unique references public.paystack_test_payments(reference),
 customer_id uuid not null references auth.users(id),actor_id uuid not null references auth.users(id),
 transaction_id text not null check(transaction_id ~ '^[1-9][0-9]{0,19}$'),
 amount_minor bigint not null check(amount_minor>0),currency text not null check(currency='NGN'),
 provider_id text unique check(provider_id ~ '^[1-9][0-9]{0,19}$'),
 status text not null default 'uncertain' check(status in ('uncertain','pending','processing','needs-attention','failed','processed')),
 version integer not null default 0 check(version>=0),created_at timestamptz not null default now(),checked_at timestamptz
);
create index test_refunds_customer on public.paystack_test_refunds(customer_id,created_at desc);
create index test_refunds_actor on public.paystack_test_refunds(actor_id);
alter table public.paystack_test_refunds enable row level security;
revoke all on public.paystack_test_refunds from anon,authenticated;
grant all on public.paystack_test_refunds to service_role;
create function public.reserve_paystack_test_refund(target_run uuid,actor uuid,new_id uuid) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare r public.test_order_runs;p public.paystack_test_payments;f public.paystack_test_refunds;begin
 if not exists(select 1 from public.staff_roles where user_id=actor and role='owner') then raise exception 'Forbidden';end if;
 select * into r from public.test_order_runs where id=target_run for update;
 if not found then raise exception 'Test order not found';end if;
 select * into f from public.paystack_test_refunds where run_id=r.id;
 if found then return jsonb_build_object('refund',to_jsonb(f),'created',false);end if;
 select * into p from public.paystack_test_payments where reference=r.payment_reference for update;
 if not found or p.status is distinct from 'success' or p.provider_id is null or p.provider_id !~ '^[1-9][0-9]{0,19}$'
 or p.customer_id is distinct from r.customer_id or p.order_id is distinct from r.source_order_id
 or r.document->>'stage' is distinct from 'cancelled' or r.document->'refund'->>'status' is distinct from 'pending'
 or (r.document->'refund'->>'amount_minor')::bigint is distinct from p.amount_minor
 or not exists(select 1 from jsonb_array_elements(coalesce(r.document->'cancellations','[]')) c where c->>'status'='approved')
 then raise exception 'A confirmed TEST receipt and approved cancellation with a pending full refund are required';end if;
 insert into public.paystack_test_refunds(id,run_id,payment_reference,customer_id,actor_id,transaction_id,amount_minor,currency)
 values(new_id,r.id,p.reference,p.customer_id,actor,p.provider_id,p.amount_minor,p.currency) returning * into f;
 return jsonb_build_object('refund',to_jsonb(f),'created',true);
end;$$;
create function public.finish_paystack_test_refund(target_refund uuid,expected_version integer,proof jsonb) returns public.paystack_test_refunds
language plpgsql security invoker set search_path='' as $$
declare f public.paystack_test_refunds;begin
 select * into f from public.paystack_test_refunds where id=target_refund for update;
 if not found then raise exception 'Refund not found';end if;
 if proof->>'domain' is distinct from 'test' or proof->>'currency' is distinct from f.currency
 or (proof->>'amount')::bigint is distinct from f.amount_minor or proof->>'transaction_id' is distinct from f.transaction_id
 or proof->>'merchant_note' is distinct from 'BuyAm TEST refund '||f.id::text
 or proof->>'id' is null or proof->>'id' !~ '^[1-9][0-9]{0,19}$'
 or proof->>'status' is null or proof->>'status' not in ('pending','processing','needs-attention','failed','processed')
 or (f.provider_id is not null and f.provider_id is distinct from proof->>'id')
 then raise exception 'Refund proof does not match the saved TEST request';end if;
 -- Ignore stale network responses and never downgrade a completed provider refund.
 if f.status='processed' or f.version is distinct from expected_version then return f;end if;
 update public.paystack_test_refunds set provider_id=proof->>'id',status=proof->>'status',checked_at=now(),version=version+1 where id=f.id returning * into f;
 return f;
end;$$;
-- Both paths lock the test run first, so a simulation and a real TEST-provider
-- reservation cannot win concurrently or present conflicting refund evidence.
create function public.guard_test_refund_simulation() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
 if new.document->'refund' is distinct from old.document->'refund'
 and exists(select 1 from public.paystack_test_refunds where run_id=old.id)
 then raise exception 'Provider TEST refund already reserved; inspect provider status';end if;
 return new;
end;$$;
create trigger test_refund_simulation_guard before update on public.test_order_runs
for each row execute function public.guard_test_refund_simulation();
revoke all on function public.guard_test_refund_simulation() from public,anon,authenticated;
revoke all on function public.reserve_paystack_test_refund(uuid,uuid,uuid),public.finish_paystack_test_refund(uuid,integer,jsonb) from public,anon,authenticated;
grant execute on function public.reserve_paystack_test_refund(uuid,uuid,uuid),public.finish_paystack_test_refund(uuid,integer,jsonb) to service_role;
commit;
