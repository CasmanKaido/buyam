begin;
drop function public.claim_product_import();
create function public.claim_product_import(only_customer uuid default null) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare job public.product_import_jobs;begin
 delete from public.product_import_jobs where (only_customer is null or customer_id=only_customer) and expires_at<clock_timestamp()-interval '7 days';
 update public.product_import_jobs set status='failed',result_code='expired',lease_token=null,lease_until=null
 where (only_customer is null or customer_id=only_customer) and status in ('queued','running') and expires_at<=clock_timestamp();
 update public.product_import_jobs set status='failed',result_code='attempt_limit',lease_token=null,lease_until=null
 where (only_customer is null or customer_id=only_customer) and status in ('queued','running') and attempts>=3 and (lease_until is null or lease_until<=clock_timestamp());
 select * into job from public.product_import_jobs where (only_customer is null or customer_id=only_customer) and status in ('queued','running') and attempts<3 and expires_at>clock_timestamp()
 and available_at<=clock_timestamp() and (lease_until is null or lease_until<=clock_timestamp()) order by created_at for update skip locked limit 1;
 if not found then return null;end if;
 update public.product_import_jobs set status='running',attempts=attempts+1,lease_token=gen_random_uuid(),lease_until=clock_timestamp()+interval '90 seconds',result_code='retrieving'
 where id=job.id returning * into job;
 return to_jsonb(job);
end;$$;

revoke all on function public.claim_product_import(uuid) from public,anon,authenticated;
grant execute on function public.claim_product_import(uuid) to service_role;
commit;
