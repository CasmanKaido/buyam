begin;
-- Recovery metadata lives on the private receipt, so deletion and retention
-- follow the receipt. Provider outcomes are still written only by verification.
alter table public.paystack_test_payments
 add column recheck_attempts integer not null default 0 check(recheck_attempts between 0 and 12),
 add column recheck_next_at timestamptz not null default (now()+interval '5 minutes'),
 add column recheck_last_at timestamptz,
 add column recheck_lease uuid,
 add column recheck_lease_until timestamptz,
 add column recheck_stopped boolean not null default false,
 add column recheck_result text check(recheck_result in ('verified','provider_unavailable','retry_limit'));
create index paystack_test_recheck_due on public.paystack_test_payments(recheck_next_at,reference)
 where status in ('initializing','pending') and not recheck_stopped;

create function public.claim_paystack_rechecks(batch_size integer default 3)
returns table(reference text,lease uuid) language plpgsql security invoker set search_path='' as $$
begin
 if batch_size is null or batch_size<1 or batch_size>3 then raise exception 'Invalid batch size';end if;
 -- Expired last attempts are recoverable as a review item, not a false failure.
 update public.paystack_test_payments p set recheck_stopped=true,recheck_result='retry_limit',recheck_lease=null,recheck_lease_until=null
 where p.status in ('initializing','pending') and not p.recheck_stopped
 and (p.recheck_attempts>=12 or p.created_at<now()-interval '72 hours')
 and (p.recheck_lease_until is null or p.recheck_lease_until<=now());
 return query
 with candidates as (
  select p.reference from public.paystack_test_payments p
  where p.status in ('initializing','pending') and not p.recheck_stopped and p.recheck_attempts<12
   and p.recheck_next_at<=now() and (p.recheck_lease_until is null or p.recheck_lease_until<=now())
  order by p.recheck_next_at,p.reference for update skip locked limit batch_size
 )
 update public.paystack_test_payments p set recheck_attempts=p.recheck_attempts+1,
  recheck_last_at=now(),recheck_lease=gen_random_uuid(),recheck_lease_until=now()+interval '3 minutes'
 from candidates c where p.reference=c.reference returning p.reference,p.recheck_lease;
end;$$;

create function public.settle_paystack_recheck(target_reference text,lease uuid,result text)
returns boolean language plpgsql security invoker set search_path='' as $$
declare p public.paystack_test_payments;begin
 if result is null or result not in ('verified','provider_unavailable') then raise exception 'Invalid recheck result';end if;
 select * into p from public.paystack_test_payments where reference=target_reference for update;
 if not found or lease is null or p.recheck_lease is distinct from lease or p.recheck_lease_until<=now() then return false;end if;
 update public.paystack_test_payments set recheck_lease=null,recheck_lease_until=null,
  recheck_result=case when p.status in ('initializing','pending') and (p.recheck_attempts>=12 or p.created_at<now()-interval '72 hours') then 'retry_limit' else result end,
  recheck_stopped=p.status in ('initializing','pending') and (p.recheck_attempts>=12 or p.created_at<now()-interval '72 hours'),
  recheck_next_at=now()+make_interval(mins=>least(360,5*power(2,least(p.recheck_attempts,7))::integer))
 where reference=target_reference;
 return true;
end;$$;
revoke all on function public.claim_paystack_rechecks(integer),public.settle_paystack_recheck(text,uuid,text) from public,anon,authenticated;
grant execute on function public.claim_paystack_rechecks(integer),public.settle_paystack_recheck(text,uuid,text) to service_role;
commit;
