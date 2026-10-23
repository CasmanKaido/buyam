begin;
do $$
declare owner_id uuid;q uuid:=gen_random_uuid();o uuid:=gen_random_uuid();r uuid:=gen_random_uuid();f uuid:=gen_random_uuid();p text:='buyam-'||gen_random_uuid()::text;first_result jsonb;again jsonb;row_result public.paystack_test_refunds;proof jsonb;begin
 select user_id into strict owner_id from public.staff_roles where role='owner' limit 1;
 insert into public.quotes(id,email,product,url,quantity,address,access_hash,access_expires_at,customer_id)
 values(q,'refund-rollback@example.invalid','TEST refund rollback','https://www.amazon.com/dp/B09XS7JWHH',1,'Synthetic rollback address',repeat('0',64),now()+interval '1 day',owner_id);
 insert into public.orders(id,quote_id,customer_id,created_at,version,document)
 values(o,q,owner_id,now(),0,jsonb_build_object('id',o,'quote_id',q,'customer_id',owner_id,'version',0,'payment','not_started','sample_paid',false,'stage','awaiting_payment'));
 insert into public.paystack_test_payments(reference,order_id,customer_id,quote_revision,amount_minor,currency,email,status,provider_id,verified_at)
 values(p,o,owner_id,1,10000,'NGN','refund-rollback@example.invalid','success','900000000000001',now());
 insert into public.test_order_runs(id,source_order_id,customer_id,payment_reference,document)
 values(r,o,owner_id,p,jsonb_build_object('id',r,'customer_id',owner_id,'version',0,'payment','demo_verified','sample_paid',true,'stage','awaiting_purchase','test_run',jsonb_build_object('source_order_id',o,'payment_reference',p)));
 begin perform public.reserve_paystack_test_refund(r,owner_id,f);raise exception 'FAIL active run refunded';exception when others then if sqlerrm like 'FAIL%' then raise;end if;end;
 update public.test_order_runs set document=document||jsonb_build_object('stage','cancelled','refund',jsonb_build_object('status','pending','amount_minor',10000),'cancellations',jsonb_build_array(jsonb_build_object('status','approved'))) where id=r;
 begin perform public.reserve_paystack_test_refund(r,gen_random_uuid(),f);raise exception 'FAIL non-owner started';exception when others then if sqlerrm like 'FAIL%' then raise;end if;end;
 first_result:=public.reserve_paystack_test_refund(r,owner_id,f);
 again:=public.reserve_paystack_test_refund(r,owner_id,gen_random_uuid());
 if first_result->>'created'<>'true' or again->>'created'<>'false' or first_result->'refund'->>'id' is distinct from again->'refund'->>'id' then raise exception 'FAIL duplicate reservation';end if;
 if first_result->'refund'->>'status'<>'uncertain' then raise exception 'FAIL unsafe initial status';end if;
 proof:=jsonb_build_object('id','900000000000002','transaction_id','900000000000001','amount',10000,'currency','NGN','domain','test','status','pending','merchant_note','BuyAm TEST refund '||f::text);
 begin perform public.finish_paystack_test_refund(f,0,proof||'{"domain":"live"}');raise exception 'FAIL live proof accepted';exception when others then if sqlerrm like 'FAIL%' then raise;end if;end;
 begin perform public.finish_paystack_test_refund(f,0,proof||'{"amount":1}');raise exception 'FAIL wrong amount accepted';exception when others then if sqlerrm like 'FAIL%' then raise;end if;end;
 row_result:=public.finish_paystack_test_refund(f,0,proof);
 if row_result.status<>'pending' or row_result.version<>1 then raise exception 'FAIL initial proof';end if;
 row_result:=public.finish_paystack_test_refund(f,1,proof||'{"status":"processing"}');
 row_result:=public.finish_paystack_test_refund(f,0,proof);
 if row_result.status<>'processing' or row_result.version<>2 then raise exception 'FAIL stale response overwrote status';end if;
 row_result:=public.finish_paystack_test_refund(f,2,proof||'{"status":"processed"}');
 row_result:=public.finish_paystack_test_refund(f,3,proof);
 if row_result.status<>'processed' or row_result.version<>3 then raise exception 'FAIL processed regressed';end if;
 begin update public.test_order_runs set document=jsonb_set(document,'{refund,status}','"simulated"') where id=r;raise exception 'FAIL simulation conflict';exception when others then if sqlerrm like 'FAIL%' then raise;end if;end;
 if (select document->>'payment' from public.orders where id=o)<>'not_started' then raise exception 'FAIL live order changed';end if;
end;$$;
rollback;
select 'PASS: refund permission, eligibility, duplicate, proof, stale, terminal and simulation guards; all fixtures rolled back' as result;
