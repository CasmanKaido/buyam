begin;
insert into auth.users(id,email,email_confirmed_at) values('f6000000-0000-4000-8000-000000000001','submission-owner@example.invalid',now()),('f6000000-0000-4000-8000-000000000002','submission-other@example.invalid',now());
do $$ declare owner uuid:='f6000000-0000-4000-8000-000000000001';other_id uuid:='f6000000-0000-4000-8000-000000000002';key uuid:='f6000000-0000-4000-8000-000000000010';doc jsonb;result jsonb;begin
 doc:=jsonb_build_object('id','f6000000-0000-4000-8000-000000000011','customer_id',owner,'email','submission-owner@example.invalid','product','Submission test fixture','url','https://www.amazon.com/dp/BUYAMTEST','quantity',1,'variation','New','address','Synthetic test address','access_hash',repeat('a',64),'created_at',now(),'status','requested','state_version',0,'revision',0,'revisions','[]'::jsonb,'conversation','[]'::jsonb,'delivery','{"recipient_name":"Test Recipient","phone":"+2348012345678","state":"Lagos","city":"Ikeja","address_line":"14 Synthetic Example Street","country":"NG"}'::jsonb);
 begin perform public.submit_quotation(owner,key,repeat('b',64),doc||'{"delivery":{}}');raise exception 'Invalid quote committed';exception when check_violation then null;end;
 if exists(select 1 from public.quote_submissions where customer_id=owner and request_id=key) or exists(select 1 from public.quotes where id=(doc->>'id')::uuid) then raise exception 'Failed creation left a partial reservation or quote';end if;
 if exists(select 1 from public.usage_counters where action='quote' and subject=owner::text) then raise exception 'Invalid quote consumed allowance';end if;
 result:=public.submit_quotation(owner,key,repeat('b',64),doc);if result->>'replayed'<>'false' then raise exception 'Initial submission missing';end if;
 result:=public.submit_quotation(owner,key,repeat('b',64),doc||jsonb_build_object('id',gen_random_uuid(),'access_hash',repeat('c',64)));if result->>'replayed'<>'true' or result->>'id'<>doc->>'id' then raise exception 'Retry duplicated quotation';end if;
 result:=public.submit_quotation(owner,key,repeat('d',64),doc);if result->>'conflict'<>'true' then raise exception 'Different payload reused silently';end if;
 if (select access_hash from public.quotes where id=(doc->>'id')::uuid)<>repeat('a',64) then raise exception 'Retry rotated capability';end if;
 update public.quotes set status='needs_information',state_version=1 where id=(doc->>'id')::uuid;
 result:=public.submit_quotation(owner,key,repeat('b',64),doc);if result->>'status'<>'needs_information' then raise exception 'Replay did not preserve later workflow changes';end if;
 doc:=doc||jsonb_build_object('id','f6000000-0000-4000-8000-000000000012','customer_id',other_id,'email','submission-other@example.invalid');
 result:=public.submit_quotation(other_id,key,repeat('b',64),doc);if result->>'replayed'<>'false' then raise exception 'Key leaked across accounts';end if;
 if (select count(*) from public.quote_submissions where request_id=key)<>2 then raise exception 'Invalid dedup count';end if;
 for i in 1..9 loop perform public.consume_usage('quote',other_id);end loop;
 result:=public.submit_quotation(other_id,gen_random_uuid(),repeat('f',64),doc||jsonb_build_object('id',gen_random_uuid()));
 if result->>'limited'<>'true' or (result->>'retry_after')::integer<1 then raise exception 'Full quote allowance bypassed';end if;
 result:=public.submit_quotation(other_id,key,repeat('b',64),doc);
 if result->>'replayed'<>'true' then raise exception 'Quota blocked saved request retry';end if;
 if (select count(*) from public.quote_submissions where customer_id=other_id)<>1 then raise exception 'Denied quote left reservation';end if;

end $$;
set local role authenticated;
do $$ begin
 begin perform quote_id from public.quote_submissions;raise exception 'Customer could read private ledger';exception when insufficient_privilege then null;end;
 begin perform public.submit_quotation(null,null,null,'{}');raise exception 'Customer could invoke submit RPC';exception when insufficient_privilege then null;end;
end $$;
set local role anon;
do $$ begin
 begin perform quote_id from public.quote_submissions;raise exception 'Anonymous ledger read';exception when insufficient_privilege then null;end;
 begin perform public.submit_quotation(null,null,null,'{}');raise exception 'Anonymous submit RPC';exception when insufficient_privilege then null;end;
end $$;
reset role;
rollback;
