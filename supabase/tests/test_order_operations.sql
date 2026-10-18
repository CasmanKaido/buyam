begin;
insert into auth.users(id,email,email_confirmed_at) values('f4000000-0000-4000-8000-000000000001','operations-customer@example.invalid',now()),('f4000000-0000-4000-8000-000000000002','operations-staff@example.invalid',now());
insert into public.staff_roles(user_id,role) values('f4000000-0000-4000-8000-000000000002','staff');
insert into public.quotes(id,customer_id,email,product,url,quantity,address,access_hash,status,total_minor,expires_at,revision,accepted_revision)
values('f4000000-0000-4000-8000-000000000011','f4000000-0000-4000-8000-000000000001','operations-customer@example.invalid','Operations SQL fixture','https://www.amazon.com/dp/BUYAMTEST',1,'Test only',repeat('a',64),'accepted',10000,now()+interval '1 day',1,1);
insert into public.orders(id,quote_id,customer_id,created_at,version,document) values('f4000000-0000-4000-8000-000000000021','f4000000-0000-4000-8000-000000000011','f4000000-0000-4000-8000-000000000001',now(),0,
'{"id":"f4000000-0000-4000-8000-000000000021","quote_id":"f4000000-0000-4000-8000-000000000011","customer_id":"f4000000-0000-4000-8000-000000000001","quote_revision":1,"total_minor":10000,"version":0,"payment":"not_started","stage":"awaiting_payment","sample_paid":false}');
update public.quotes set order_id='f4000000-0000-4000-8000-000000000021' where id='f4000000-0000-4000-8000-000000000011';
do $$ declare doc jsonb;changed jsonb;customer uuid:='f4000000-0000-4000-8000-000000000001';staff uuid:='f4000000-0000-4000-8000-000000000002';source uuid:='f4000000-0000-4000-8000-000000000021';run uuid;begin
 begin perform public.start_test_order(source,customer);raise exception 'Unverified test start allowed';exception when raise_exception then if sqlerrm<>'A current verified Paystack test receipt is required' then raise;end if;end;
 insert into public.paystack_test_payments(reference,order_id,customer_id,quote_revision,amount_minor,currency,email,status,verified_at) values('buyam-f4000000-0000-4000-8000-000000000031',source,customer,1,10000,'NGN','operations-customer@example.invalid','success',now());
 doc:=public.start_test_order(source,customer);run:=(doc->>'id')::uuid;
 if public.start_test_order(source,customer) is distinct from doc then raise exception 'Start retry duplicated a run';end if;
 changed:=doc||jsonb_build_object('version',1,'events',(doc->'events')||jsonb_build_array(jsonb_build_object('id','event1','kind','note','stage','awaiting_purchase','note','Test note','at',now())));
 begin perform public.commit_test_order(run,customer,0,'note',changed);raise exception 'Customer wrote staff operation';exception when raise_exception then if sqlerrm<>'Forbidden' then raise;end if;end;
 begin perform public.commit_test_order(run,staff,0,'note',changed||'{"total_minor":1}');raise exception 'Saved amount changed';exception when raise_exception then if sqlerrm<>'Invalid test order update' then raise;end if;end;
 begin perform public.commit_test_order(run,staff,1,'note',changed);raise exception 'Stale test write accepted';exception when sqlstate 'PT409' then null;end;
 perform public.commit_test_order(run,staff,0,'note',changed);
 if (select count(*) from public.test_order_activity where run_id=run)<>2 then raise exception 'Missing atomic audit';end if;
 if (select document->>'payment' from public.orders where id=source)<>'not_started' then raise exception 'Real order payment changed';end if;
 delete from public.staff_roles where user_id=staff;
 begin perform public.commit_test_order(run,staff,1,'note',changed);raise exception 'Revoked staff kept access';exception when raise_exception then if sqlerrm<>'Forbidden' then raise;end if;end;
end $$;
set local role authenticated;
do $$ begin
 begin perform id from public.test_order_runs;raise exception 'Private test records exposed';exception when insufficient_privilege then null;end;
 begin perform id from public.test_order_activity;raise exception 'Private audit exposed';exception when insufficient_privilege then null;end;
 begin perform public.start_test_order(null,null);raise exception 'Public test start';exception when insufficient_privilege then null;end;
 begin perform public.commit_test_order(null,null,0,'note','{}');raise exception 'Public test write';exception when insufficient_privilege then null;end;
end $$;
set local role anon;
do $$ begin
 begin perform id from public.test_order_runs;raise exception 'Anonymous test read';exception when insufficient_privilege then null;end;
 begin perform public.start_test_order(null,null);raise exception 'Anonymous test write';exception when insufficient_privilege then null;end;
end $$;
reset role;
rollback;
