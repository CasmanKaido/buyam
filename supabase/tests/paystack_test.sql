begin;
insert into auth.users(id,email,email_confirmed_at) values('f3000000-0000-4000-8000-000000000001','buyam-paystack-qa@example.invalid',now());
insert into public.quotes(id,customer_id,email,product,url,quantity,address,access_hash,status,total_minor,expires_at,revision,accepted_revision)
values('f3000000-0000-4000-8000-000000000011','f3000000-0000-4000-8000-000000000001','buyam-paystack-qa@example.invalid','Paystack SQL fixture','https://www.amazon.com/dp/test',1,'Test only',repeat('a',64),'accepted',10000,now()+interval '1 day',1,1);
insert into public.orders(id,quote_id,customer_id,created_at,version,document) values('f3000000-0000-4000-8000-000000000021','f3000000-0000-4000-8000-000000000011','f3000000-0000-4000-8000-000000000001',now(),0,
'{"id":"f3000000-0000-4000-8000-000000000021","quote_id":"f3000000-0000-4000-8000-000000000011","customer_id":"f3000000-0000-4000-8000-000000000001","quote_revision":1,"total_minor":10000,"version":0,"payment":"not_started","stage":"awaiting_payment","sample_paid":false}');
update public.quotes set order_id='f3000000-0000-4000-8000-000000000021' where id='f3000000-0000-4000-8000-000000000011';
do $$ declare result jsonb; p public.paystack_test_payments;proof jsonb;begin
 result:=public.reserve_paystack_test('f3000000-0000-4000-8000-000000000021','f3000000-0000-4000-8000-000000000001',0,1,'buyam-f3000000-0000-4000-8000-000000000031');
 if result->>'created'<>'true' or (result->'payment'->>'amount_minor')::bigint<>10000 then raise exception 'Server amount reservation failed';end if;
 result:=public.reserve_paystack_test('f3000000-0000-4000-8000-000000000021','f3000000-0000-4000-8000-000000000001',0,1,'buyam-f3000000-0000-4000-8000-000000000032');
 if result->>'created'<>'false' or result->'payment'->>'reference'<>'buyam-f3000000-0000-4000-8000-000000000031' then raise exception 'Checkout retry duplicated the reference';end if;
 begin perform public.reserve_paystack_test('f3000000-0000-4000-8000-000000000021','f3000000-0000-4000-8000-000000000001',1,1,'buyam-f3000000-0000-4000-8000-000000000033');raise exception 'Stale checkout allowed';exception when sqlstate 'PT409' then null;end;
 proof:='{"reference":"buyam-f3000000-0000-4000-8000-000000000031","amount":1,"currency":"NGN","domain":"test","status":"success","id":"qa-test-1","email":"buyam-paystack-qa@example.invalid"}';
 p:=public.finish_paystack_test(proof);if p.status<>'review_required' then raise exception 'Wrong amount accepted';end if;
 delete from public.paystack_test_payments where reference=p.reference;
 perform public.reserve_paystack_test('f3000000-0000-4000-8000-000000000021','f3000000-0000-4000-8000-000000000001',0,1,'buyam-f3000000-0000-4000-8000-000000000031');
 p:=public.finish_paystack_test(proof||'{"amount":10000,"status":"failed"}');
 if p.status<>'failed' then raise exception 'Failed payment did not remain unpaid';end if;
 result:=public.reserve_paystack_test('f3000000-0000-4000-8000-000000000021','f3000000-0000-4000-8000-000000000001',0,1,'buyam-f3000000-0000-4000-8000-000000000032');
 if result->>'created'<>'true' then raise exception 'Failed payment prevented a new attempt';end if;
 p:=public.finish_paystack_test(proof||'{"amount":10000}');
 if p.status<>'success' then raise exception 'Late successful test result lost';end if;
 delete from public.paystack_test_payments where order_id='f3000000-0000-4000-8000-000000000021';
 perform public.reserve_paystack_test('f3000000-0000-4000-8000-000000000021','f3000000-0000-4000-8000-000000000001',0,1,'buyam-f3000000-0000-4000-8000-000000000031');
 begin perform public.finish_paystack_test(proof||'{"domain":"live"}');raise exception 'Live result accepted';exception when raise_exception then if sqlerrm<>'Only sandbox results are accepted' then raise;end if;end;
 proof:=proof||'{"amount":10000}';p:=public.finish_paystack_test(proof);
 if p.status<>'success' then raise exception 'Valid sandbox receipt rejected';end if;
 if (public.finish_paystack_test(proof)).verified_at<>p.verified_at then raise exception 'Duplicate settlement changed receipt';end if;
 if (select count(*) from public.paystack_test_payments where order_id=p.order_id)<>1 then raise exception 'Duplicate receipt';end if;
 if (select document->>'payment' from public.orders where id=p.order_id)<>'not_started' or (select document->>'stage' from public.orders where id=p.order_id)<>'awaiting_payment' then raise exception 'Sandbox receipt started real fulfilment';end if;
end $$;
set local role authenticated;
do $$ begin
 begin perform reference from public.paystack_test_payments;raise exception 'Private billing records exposed';exception when insufficient_privilege then null;end;
 begin perform public.finish_paystack_test('{}');raise exception 'Customer could settle payment';exception when insufficient_privilege then null;end;
 begin perform public.reserve_paystack_test(null,null,0,1,'test');raise exception 'Customer could reserve payment directly';exception when insufficient_privilege then null;end;
end $$;
set local role anon;
do $$ begin
 begin perform reference from public.paystack_test_payments;raise exception 'Anonymous billing read';exception when insufficient_privilege then null;end;
 begin perform public.finish_paystack_test('{}');raise exception 'Anonymous payment mutation';exception when insufficient_privilege then null;end;
end $$;
reset role;
rollback;
