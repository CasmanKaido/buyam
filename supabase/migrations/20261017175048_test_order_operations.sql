begin;
-- Test fulfilment is deliberately separate from live orders and financial reports.
create table public.test_order_runs (
 id uuid primary key default gen_random_uuid(),source_order_id uuid not null references public.orders(id),
 customer_id uuid not null references auth.users(id),payment_reference text not null unique references public.paystack_test_payments(reference),
 version integer not null default 0,document jsonb not null,created_at timestamptz not null default now(),
 constraint test_run_identity check (((document->>'id')::uuid=id and (document->>'customer_id')::uuid=customer_id and (document->>'version')::integer=version and document->>'payment'='demo_verified' and document->>'sample_paid'='true' and document->>'stage' in ('awaiting_purchase','purchased','us_warehouse','shipped','arrived_nigeria','out_for_delivery','delivered','cancelled') and document->'test_run'->>'source_order_id'=source_order_id::text and document->'test_run'->>'payment_reference'=payment_reference) is true)
);
create index test_runs_source on public.test_order_runs(source_order_id);
create index test_runs_customer on public.test_order_runs(customer_id,created_at desc);
create table public.test_order_activity (
 id uuid primary key default gen_random_uuid(),run_id uuid not null references public.test_order_runs(id),actor_id uuid not null references auth.users(id),
 action text not null,at timestamptz not null default now(),version integer not null,unique(run_id,version)
);
create index test_activity_actor on public.test_order_activity(actor_id);
alter table public.test_order_runs enable row level security;
alter table public.test_order_activity enable row level security;
revoke all on public.test_order_runs,public.test_order_activity from anon,authenticated;
grant all on public.test_order_runs,public.test_order_activity to service_role;
create function public.start_test_order(target_order uuid,actor uuid) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare o public.orders;q public.quotes;p public.paystack_test_payments;r public.test_order_runs;doc jsonb;run_id uuid:=gen_random_uuid();begin
 perform 1 from public.workflow_settings where id=true for update;
 select * into o from public.orders where id=target_order;
 if not found or o.customer_id is distinct from actor then raise exception 'Order not found';end if;
 select * into q from public.quotes where id=o.quote_id for update;
 select * into o from public.orders where id=target_order for update;
 select * into p from public.paystack_test_payments where order_id=o.id and customer_id=actor and quote_revision=q.accepted_revision and status='success' and amount_minor=q.total_minor and verified_at is not null order by created_at desc limit 1;
 if not found or q.status<>'accepted' or (o.document->>'quote_revision')::integer<>p.quote_revision or o.document->>'stage'<>'awaiting_payment' or o.document->>'issue' is not null or exists(select 1 from jsonb_array_elements(coalesce(o.document->'cancellations','[]')) c where c->>'status'='pending') then raise exception 'A current verified Paystack test receipt is required';end if;
 select * into r from public.test_order_runs where payment_reference=p.reference;
 if found then return r.document;end if;
 doc:=(o.document-'operations'-'refund'-'payment_attempts'-'cancelled_from')||jsonb_build_object('id',run_id,'version',0,'stage','awaiting_purchase','payment','demo_verified','sample_paid',true,'carrier','','tracking_number','','issue',null,'cancellations','[]'::jsonb,'events',jsonb_build_array(jsonb_build_object('id',gen_random_uuid(),'kind','milestone','stage','awaiting_purchase','note','Paystack test verified. This is a test journey; no real purchase, shipment or payment occurs.','at',now())),'test_run',jsonb_build_object('source_order_id',o.id,'payment_reference',p.reference));
 insert into public.test_order_runs(id,source_order_id,customer_id,payment_reference,document) values(run_id,o.id,actor,p.reference,doc);
 insert into public.test_order_activity(run_id,actor_id,action,version) values(run_id,actor,'start',0);
 return doc;
end;$$;
create function public.commit_test_order(target_run uuid,actor uuid,expected_version integer,operation text,next_document jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare r public.test_order_runs;is_staff boolean;old_stage text;new_stage text;stages text[]:=array['awaiting_purchase','purchased','us_warehouse','shipped','arrived_nigeria','out_for_delivery','delivered'];mutable text[]:=array['version','stage','events','carrier','tracking_number','issue','operations','cancellations','cancelled_from','refund','fulfillment_hold'];begin
 select * into r from public.test_order_runs where id=target_run for update;
 if not found then raise exception 'Test order not found';end if;
 select exists(select 1 from public.staff_roles where user_id=actor and role in ('staff','owner')) into is_staff;
 if not is_staff and (operation<>'request_cancellation' or r.customer_id is distinct from actor) then raise exception 'Forbidden';end if;
 if r.version is distinct from expected_version then raise sqlstate 'PT409' using message='Test order changed';end if;
 if (next_document->>'version')::integer is distinct from r.version+1 or (next_document-mutable) is distinct from (r.document-mutable) or jsonb_array_length(next_document->'events') is distinct from jsonb_array_length(r.document->'events')+1 then raise exception 'Invalid test order update';end if;
 old_stage:=r.document->>'stage';new_stage:=next_document->>'stage';
 if operation='advance' then
  if new_stage is distinct from stages[array_position(stages,old_stage)+1] or r.document->>'issue' is not null or exists(select 1 from jsonb_array_elements(coalesce(r.document->'operations'->'reviews','[]')) x where x->>'resolved_at' is null) or exists(select 1 from jsonb_array_elements(coalesce(r.document->'cancellations','[]')) c where c->>'status'='pending') then raise exception 'Test fulfilment is paused or milestone is invalid';end if;
 elsif operation='approve_cancellation' then
  if new_stage is distinct from 'cancelled' then raise exception 'Cancellation must stop test fulfilment';end if;
 elsif operation in ('request_cancellation','reject_cancellation','simulate_refund','note','delay','resolve','tracking','flag_review','resolve_review') then
  if new_stage is distinct from old_stage then raise exception 'This operation cannot change milestone';end if;
 else raise exception 'Unknown test operation';end if;
 if not is_staff and (next_document-array['cancellations','version','events']) is distinct from (r.document-array['cancellations','version','events']) then raise exception 'Customers can only request cancellation';end if;
 update public.test_order_runs set document=next_document,version=version+1 where id=r.id;
 insert into public.test_order_activity(run_id,actor_id,action,version) values(r.id,actor,operation,r.version+1);
 return next_document;
end;$$;
revoke all on function public.start_test_order(uuid,uuid),public.commit_test_order(uuid,uuid,integer,text,jsonb) from public,anon,authenticated;
grant execute on function public.start_test_order(uuid,uuid),public.commit_test_order(uuid,uuid,integer,text,jsonb) to service_role;
commit;
