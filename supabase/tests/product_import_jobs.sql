begin;
insert into auth.users(id,email) values('fa000000-0000-4000-8000-000000000001','import-job-qa@example.invalid');
-- Every claim and state change below is restricted to the disposable actor.
set local role service_role;
do $$ declare actor uuid:='fa000000-0000-4000-8000-000000000001';request uuid:=gen_random_uuid();a jsonb;b jsonb;c jsonb;original_lease uuid;payload jsonb;begin
 a:=public.enqueue_product_import(actor,request,'https://www.amazon.com/dp/B0BUYAM001');
 b:=public.enqueue_product_import(actor,request,'https://www.amazon.com/dp/B0BUYAM001');
 if a->>'id'<>b->>'id' or (select used from public.usage_counters where action='import' and subject=actor::text and period=60)<>1 then raise exception 'Replay consumed another job/quota';end if;
 begin perform public.enqueue_product_import(actor,request,'https://www.amazon.com/dp/B0OTHER001');raise exception 'Changed replay allowed';exception when sqlstate 'PT409' then null;end;
 b:=public.claim_product_import(actor);original_lease:=(b->>'lease_token')::uuid;
 if b->>'id'<>a->>'id' or (b->>'attempts')::integer<>1 or public.claim_product_import(actor) is not null then raise exception 'Claim exclusion failed';end if;
 if public.settle_product_import((b->>'id')::uuid,gen_random_uuid(),null) then raise exception 'Wrong lease settled';end if;
 update public.product_import_jobs set lease_until=now()-interval '1 second' where id=(b->>'id')::uuid;
 c:=public.claim_product_import(actor);if (c->>'attempts')::integer<>2 or c->>'lease_token'=original_lease::text then raise exception 'Crash recovery failed';end if;
 if public.settle_product_import((c->>'id')::uuid,original_lease,null) then raise exception 'Old worker settled';end if;
 payload:=jsonb_build_object('url',a->>'url','title','Synthetic fan','source','page','retrieved_at',now(),'unit_price_minor',1000,'currency','USD');
 if not public.settle_product_import((c->>'id')::uuid,(c->>'lease_token')::uuid,payload) then raise exception 'Valid worker failed';end if;
 if (select status from public.product_import_jobs where id=(c->>'id')::uuid)<>'ready' then raise exception 'Result not ready';end if;
 a:=public.enqueue_product_import(actor,gen_random_uuid(),'https://www.amazon.com/dp/B0BUYAM002');
 for n in 1..3 loop
  b:=public.claim_product_import(actor);if b->>'id'<>a->>'id' then raise exception 'Wrong retry job';end if;
  perform public.settle_product_import((b->>'id')::uuid,(b->>'lease_token')::uuid,null);
  update public.product_import_jobs set available_at=now() where id=(b->>'id')::uuid;
 end loop;
 if (select status from public.product_import_jobs where id=(a->>'id')::uuid)<>'failed' or public.claim_product_import(actor) is not null then raise exception 'Retry limit failed';end if;
 a:=public.enqueue_product_import(actor,gen_random_uuid(),'https://www.amazon.com/dp/B0BUYAM003');update public.product_import_jobs set expires_at=now()-interval '1 second' where id=(a->>'id')::uuid;
 b:=public.claim_product_import(actor);if b is not null or (select status from public.product_import_jobs where id=(a->>'id')::uuid)<>'failed' then raise exception 'Expiry failed';end if;
 for n in 1..3 loop perform public.enqueue_product_import(actor,gen_random_uuid(),'https://www.amazon.com/dp/B0BUYAM001');end loop;
 a:=public.enqueue_product_import(actor,gen_random_uuid(),'https://www.amazon.com/dp/B0BUYAM001');if not (a->>'limited')::boolean then raise exception 'Active lookup limit failed';end if;
end $$;
set local role authenticated;
do $$ begin
 begin perform * from public.product_import_jobs;raise exception 'Public table access';exception when insufficient_privilege then null;end;
 begin perform public.claim_product_import('fa000000-0000-4000-8000-000000000001');raise exception 'Public worker access';exception when insufficient_privilege then null;end;
 begin perform public.enqueue_product_import('fa000000-0000-4000-8000-000000000001',gen_random_uuid(),'https://www.amazon.com/dp/B0BUYAM001');raise exception 'Public enqueue access';exception when insufficient_privilege then null;end;
end $$;
rollback;
