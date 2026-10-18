begin;
create table public.product_import_jobs(
 id uuid primary key default gen_random_uuid(),customer_id uuid not null references auth.users(id) on delete cascade,
 request_id uuid not null,url text not null check(url ~ '^https://www\.(amazon\.com/dp/[A-Z0-9]{10}|ebay\.com/itm/[0-9]{9,15}(\?var=[0-9]{1,20})?)$'),
 status text not null default 'queued' check(status in ('queued','running','ready','manual','failed')),
 attempts integer not null default 0 check(attempts between 0 and 3),created_at timestamptz not null default now(),
 expires_at timestamptz not null default now()+interval '1 hour',available_at timestamptz not null default now(),
 lease_token uuid,lease_until timestamptz,result jsonb,result_code text not null default 'queued',
 unique(customer_id,request_id),check(result is null or jsonb_typeof(result)='object' and octet_length(result::text)<=16000)
);
create index product_import_jobs_due on public.product_import_jobs(available_at,created_at) where status in ('queued','running');
alter table public.product_import_jobs enable row level security;
revoke all on public.product_import_jobs from anon,authenticated;
grant all on public.product_import_jobs to service_role;

create function public.enqueue_product_import(actor uuid,request uuid,target_url text) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare job public.product_import_jobs;quota jsonb;begin
 if actor is null or request is null or target_url is null then raise exception 'Invalid lookup';end if;
 perform pg_catalog.pg_advisory_xact_lock(481240,pg_catalog.hashtext(actor::text));
 select * into job from public.product_import_jobs where customer_id=actor and request_id=request;
 if found then
  if job.url<>target_url then raise exception using errcode='PT409',message='Lookup request changed';end if;
  return to_jsonb(job);
 end if;
 if (select count(*) from public.product_import_jobs where customer_id=actor and status in ('queued','running') and expires_at>clock_timestamp())>=3 then return jsonb_build_object('limited',true,'retry_after',60);end if;
 quota:=public.consume_usage('import',actor);
 if not (quota->>'allowed')::boolean then return jsonb_build_object('limited',true,'retry_after',(quota->>'retry_after')::integer);end if;
 insert into public.product_import_jobs(customer_id,request_id,url) values(actor,request,target_url) returning * into job;
 return to_jsonb(job);
end;$$;

create function public.claim_product_import() returns jsonb
language plpgsql security invoker set search_path='' as $$
declare job public.product_import_jobs;begin
 delete from public.product_import_jobs where expires_at<clock_timestamp()-interval '7 days';
 update public.product_import_jobs set status='failed',result_code='expired',lease_token=null,lease_until=null
 where status in ('queued','running') and expires_at<=clock_timestamp();
 update public.product_import_jobs set status='failed',result_code='attempt_limit',lease_token=null,lease_until=null
 where status in ('queued','running') and attempts>=3 and (lease_until is null or lease_until<=clock_timestamp());
 select * into job from public.product_import_jobs where status in ('queued','running') and attempts<3 and expires_at>clock_timestamp()
 and available_at<=clock_timestamp() and (lease_until is null or lease_until<=clock_timestamp()) order by created_at for update skip locked limit 1;
 if not found then return null;end if;
 update public.product_import_jobs set status='running',attempts=attempts+1,lease_token=gen_random_uuid(),lease_until=clock_timestamp()+interval '90 seconds',result_code='retrieving'
 where id=job.id returning * into job;
 return to_jsonb(job);
end;$$;

create function public.settle_product_import(job_id uuid,claim_token uuid,product jsonb) returns boolean
language plpgsql security invoker set search_path='' as $$
declare job public.product_import_jobs;begin
 select * into job from public.product_import_jobs where id=job_id for update;
 if not found or job.status<>'running' or claim_token is null or job.lease_token is distinct from claim_token or job.lease_until<=clock_timestamp() or job.expires_at<=clock_timestamp() then return false;end if;
 if product is not null and (jsonb_typeof(product)<>'object' or product->>'url' is distinct from job.url or coalesce(product->>'source','') not in ('page','provider','manual') or octet_length(product::text)>16000) then raise exception 'Invalid import result';end if;
 update public.product_import_jobs set lease_token=null,lease_until=null,result=product,
 status=case when product is not null then case when product->>'source'='manual' then 'manual' else 'ready' end when attempts>=3 then 'failed' else 'queued' end,
 result_code=case when product is not null then 'complete' when attempts>=3 then 'attempt_limit' else 'worker_retry' end,
 available_at=clock_timestamp()+interval '10 seconds'*power(2,attempts-1) where id=job.id;
 return true;
end;$$;
revoke all on function public.enqueue_product_import(uuid,uuid,text),public.claim_product_import(),public.settle_product_import(uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.enqueue_product_import(uuid,uuid,text),public.claim_product_import(),public.settle_product_import(uuid,uuid,jsonb) to service_role;
commit;
