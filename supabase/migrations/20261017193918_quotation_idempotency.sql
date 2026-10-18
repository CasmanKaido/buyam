begin;
create table public.quote_submissions (
 customer_id uuid not null references auth.users(id),request_id uuid not null,
 request_hash text not null check(request_hash ~ '^[a-f0-9]{64}$'),quote_id uuid not null unique references public.quotes(id) on delete cascade,
 created_at timestamptz not null default now(),primary key(customer_id,request_id)
);
alter table public.quote_submissions enable row level security;
revoke all on public.quote_submissions from anon,authenticated;
grant all on public.quote_submissions to service_role;
create function public.submit_quotation(actor uuid,submission_id uuid,content_hash text,new_quote jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare settings public.workflow_settings;previous public.quote_submissions;q public.quotes;begin
 -- Same lock order as quote/order workflow transactions. Creation and reservation
 -- share one commit, so a crash can never leave a saved quote without its key.
 select * into strict settings from public.workflow_settings where id=true for update;
 if actor is null or submission_id is null or content_hash is null or content_hash !~ '^[a-f0-9]{64}$' then raise exception 'Invalid submission';end if;
 select * into previous from public.quote_submissions where customer_id=actor and request_id=submission_id;
 if found then
  select * into strict q from public.quotes where id=previous.quote_id;
  return jsonb_build_object('id',q.id,'status',q.status,'replayed',true,'conflict',previous.request_hash<>content_hash);
 end if;
 q:=jsonb_populate_record(null::public.quotes,new_quote);
 if q.customer_id is distinct from actor or q.state_version is distinct from 0 or q.status is distinct from 'requested' or q.order_id is not null or q.delivery is null or q.id is null then raise exception 'Invalid new quotation';end if;
 q.review_started_at:=q.created_at;
 q.review_wait_seconds:=coalesce((settings.review->>'minutes')::integer,3)*60;
 insert into public.quotes select q.*;
 insert into public.quote_submissions(customer_id,request_id,request_hash,quote_id) values(actor,submission_id,content_hash,q.id);
 return jsonb_build_object('id',q.id,'status',q.status,'replayed',false,'conflict',false);
end;$$;
revoke all on function public.submit_quotation(uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.submit_quotation(uuid,uuid,text,jsonb) to service_role;
commit;
