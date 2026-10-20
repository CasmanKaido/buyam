begin;
insert into auth.users(id,email,email_confirmed_at) values('f3000000-0000-4000-8000-000000000001','buyam-paystack-qa@example.invalid',now());
insert into public.quotes(id,customer_id,email,product,url,quantity,address,access_hash,status,total_minor,expires_at,revision,accepted_revision)
values('f3000000-0000-4000-8000-000000000011','f3000000-0000-4000-8000-000000000001','buyam-paystack-qa@example.invalid','Paystack SQL fixture','https://www.amazon.com/dp/test',1,'Test only',repeat('a',64),'accepted',10000,now()+interval '1 day',1,1);
insert into public.orders(id,quote_id,customer_id,created_at,version,document) values('f3000000-0000-4000-8000-000000000021','f3000000-0000-4000-8000-000000000011','f3000000-0000-4000-8000-000000000001',now(),0,
'{"id":"f3000000-0000-4000-8000-000000000021","quote_id":"f3000000-0000-4000-8000-000000000011","customer_id":"f3000000-0000-4000-8000-000000000001","quote_revision":1,"total_minor":10000,"version":0,"payment":"not_started","stage":"awaiting_payment","sample_paid":false}');
update public.quotes set order_id='f3000000-0000-4000-8000-000000000021' where id='f3000000-0000-4000-8000-000000000011';
do $$ declare c record; p public.paystack_test_payments; old_lease uuid; begin
 perform public.reserve_paystack_test('f3000000-0000-4000-8000-000000000021','f3000000-0000-4000-8000-000000000001',0,1,'buyam-f3000000-0000-4000-8000-000000000031');
 update public.paystack_test_payments set recheck_next_at=now()-interval '1 year' where reference='buyam-f3000000-0000-4000-8000-000000000031';
 select * into c from public.claim_paystack_rechecks(1);
 if c.reference is distinct from 'buyam-f3000000-0000-4000-8000-000000000031' or c.lease is null then raise exception 'Due receipt was not leased';end if;
 old_lease:=c.lease;
 if exists(select 1 from public.claim_paystack_rechecks(1) x where x.reference=c.reference) then raise exception 'Active lease claimed twice';end if;
 if public.settle_paystack_recheck(c.reference,gen_random_uuid(),'verified') then raise exception 'Wrong lease accepted';end if;
 if not public.settle_paystack_recheck(c.reference,c.lease,'provider_unavailable') then raise exception 'Valid settlement failed';end if;
 select * into p from public.paystack_test_payments where reference=c.reference;
 if p.status<>'initializing' or p.recheck_result<>'provider_unavailable' or p.recheck_attempts<>1 or p.recheck_next_at<=now() or p.recheck_lease is not null then raise exception 'Outage retry falsely failed or not scheduled';end if;
 update public.paystack_test_payments set recheck_next_at=now()-interval '1 year',recheck_lease=gen_random_uuid(),recheck_lease_until=now()-interval '1 minute' where reference=c.reference;
 select * into c from public.claim_paystack_rechecks(1);
 if c.lease=old_lease or c.lease is null then raise exception 'Expired lease not recovered';end if;
 -- A webhook wins during the lease. A stale outage result cannot undo success.
 p:=public.finish_paystack_test(jsonb_build_object('reference',c.reference,'amount',10000,'currency','NGN','domain','test','status','success','id','recheck-sql-fixture','email','buyam-paystack-qa@example.invalid'));
 if p.status<>'success' then raise exception 'Recovery verification failed';end if;
 perform public.settle_paystack_recheck(c.reference,c.lease,'provider_unavailable');
 if (select status from public.paystack_test_payments where reference=c.reference)<>'success' then raise exception 'Concurrent webhook success overwritten';end if;
 if (public.finish_paystack_test(jsonb_build_object('reference',c.reference,'domain','test'))).verified_at<>p.verified_at then raise exception 'Duplicate result changed confirmation';end if;
 -- Another pending receipt reaches the limit, stays unconfirmed, and still accepts late verified proof.
 update public.paystack_test_payments set status='pending',provider_id=null,verified_at=null,recheck_attempts=12 where reference=c.reference;
 perform public.claim_paystack_rechecks(1);
 select * into p from public.paystack_test_payments where reference=c.reference;
 if not p.recheck_stopped or p.status<>'pending' or p.recheck_result<>'retry_limit' then raise exception 'Retry limit not flagged honestly';end if;
 p:=public.finish_paystack_test(jsonb_build_object('reference',c.reference,'amount',10000,'currency','NGN','domain','test','status','success','id','recheck-sql-fixture','email','buyam-paystack-qa@example.invalid'));
 if p.status<>'success' then raise exception 'Late confirmation lost after retry limit';end if;
 if (select document->>'payment' from public.orders where id=p.order_id)<>'not_started' then raise exception 'Recovery started real purchasing';end if;
 begin perform public.claim_paystack_rechecks(4);raise exception 'Oversized batch allowed';exception when raise_exception then if sqlerrm<>'Invalid batch size' then raise;end if;end;
end $$;
set local role authenticated;
do $$ begin
 begin perform public.claim_paystack_rechecks(1);raise exception 'Customer claimed payments';exception when insufficient_privilege then null;end;
 begin perform public.settle_paystack_recheck('test',null,'verified');raise exception 'Customer settled job';exception when insufficient_privilege then null;end;
end $$;
set local role anon;
do $$ begin
 begin perform public.claim_paystack_rechecks(1);raise exception 'Anonymous claimed payments';exception when insufficient_privilege then null;end;
end $$;
reset role;
rollback;
