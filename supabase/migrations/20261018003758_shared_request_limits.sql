begin;
create table public.usage_counters (
 action text not null check(action in ('import','provider','quote')),
 subject text not null, period integer not null check(period in (60,600,86400)),
 started bigint not null, used integer not null check(used>=0), expires_at timestamptz not null,
 primary key(action,subject,period)
);
create index usage_counters_expiry on public.usage_counters(action,expires_at);
alter table public.usage_counters enable row level security;
revoke all on public.usage_counters from anon,authenticated;
grant all on public.usage_counters to service_role;
create function public.consume_usage(usage_action text,actor uuid,provider_daily integer default 100) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare rules jsonb;rule jsonb;epoch bigint;boundary bigint;seen integer;retry bigint:=0;begin
 if actor is null or usage_action is null or usage_action not in ('import','provider','quote') or provider_daily is null or provider_daily<0 or provider_daily>10000 then raise exception 'Invalid usage policy';end if;
 -- One short transaction lock per action serializes all quota scopes across servers.
 perform pg_catalog.pg_advisory_xact_lock(481237,pg_catalog.hashtext(usage_action));
 epoch:=floor(extract(epoch from clock_timestamp()));
 if usage_action='provider' then
  rules:=jsonb_build_array(jsonb_build_object('subject',actor,'period',86400,'limit',30),jsonb_build_object('subject','global','period',86400,'limit',provider_daily));
 elsif usage_action='quote' then
  rules:=jsonb_build_array(jsonb_build_object('subject',actor,'period',600,'limit',10),jsonb_build_object('subject',actor,'period',86400,'limit',30),jsonb_build_object('subject','global','period',60,'limit',100));
 else
  rules:=jsonb_build_array(jsonb_build_object('subject',actor,'period',60,'limit',10),jsonb_build_object('subject',actor,'period',86400,'limit',60),jsonb_build_object('subject','global','period',60,'limit',100));
 end if;
 for rule in select value from jsonb_array_elements(rules) loop
  boundary:=(epoch/(rule->>'period')::bigint)*(rule->>'period')::bigint;
  select case when started=boundary then used else 0 end into seen from public.usage_counters where action=usage_action and subject=rule->>'subject' and period=(rule->>'period')::integer;
  if coalesce(seen,0)>=(rule->>'limit')::integer then retry:=greatest(retry,boundary+(rule->>'period')::integer-epoch);end if;
 end loop;
 if retry>0 then return jsonb_build_object('allowed',false,'retry_after',retry);end if;
 delete from public.usage_counters where action=usage_action and expires_at<clock_timestamp()-interval '2 days';
 for rule in select value from jsonb_array_elements(rules) loop
  boundary:=(epoch/(rule->>'period')::bigint)*(rule->>'period')::bigint;
  insert into public.usage_counters(action,subject,period,started,used,expires_at)
  values(usage_action,rule->>'subject',(rule->>'period')::integer,boundary,1,to_timestamp(boundary+(rule->>'period')::integer))
  on conflict(action,subject,period) do update set started=excluded.started,used=case when usage_counters.started=excluded.started then usage_counters.used+1 else 1 end,expires_at=excluded.expires_at;
 end loop;
 return jsonb_build_object('allowed',true,'retry_after',0);
end;$$;
revoke all on function public.consume_usage(text,uuid,integer) from public,anon,authenticated;
grant execute on function public.consume_usage(text,uuid,integer) to service_role;
create or replace function public.submit_quotation(actor uuid,submission_id uuid,content_hash text,new_quote jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare settings public.workflow_settings;previous public.quote_submissions;q public.quotes;quota jsonb;begin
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
 quota:=public.consume_usage('quote',actor);
 if not (quota->>'allowed')::boolean then return jsonb_build_object('limited',true,'retry_after',(quota->>'retry_after')::integer);end if;
 insert into public.quotes select q.*;
 insert into public.quote_submissions(customer_id,request_id,request_hash,quote_id) values(actor,submission_id,content_hash,q.id);
 return jsonb_build_object('id',q.id,'status',q.status,'replayed',false,'conflict',false);
end;$$;
commit;
