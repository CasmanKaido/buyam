begin;
create index quotes_browse_order on public.quotes(created_at desc,id desc);
create index orders_browse_order on public.orders(created_at desc,id desc);
create index test_runs_browse_order on public.test_order_runs(created_at desc,id desc);
create function public.browse_records(record_kind text,actor uuid,staff_scope boolean,page_number integer default 1,search_text text default '',state_filter text default 'all',lane_filter text default 'all',attention_only boolean default false,history_filter text default 'all') returns jsonb
language plpgsql security invoker set search_path='' as $$
begin
 if record_kind is null or record_kind not in ('quotes','orders','test_orders') or actor is null or staff_scope is null or page_number is null or page_number<1 or page_number>100000 or search_text is null or length(search_text)>200 or state_filter is null or state_filter !~ '^[a-z_]{1,40}$' or lane_filter is null or lane_filter not in ('all','waiting','purchases','shipments','refunds','closed') or attention_only is null or history_filter is null or history_filter not in ('all','active','completed') then raise exception 'Invalid record query';end if;
 if not exists(select 1 from auth.users where id=actor and email_confirmed_at is not null) then raise exception 'Verified account required';end if;
 if staff_scope and not exists(select 1 from public.staff_roles where user_id=actor and role in ('staff','owner')) then raise exception 'Staff required';end if;
 return (
 with base as (
  select to_jsonb(q) as record,q.id,q.created_at from public.quotes q where record_kind='quotes' and (staff_scope or q.customer_id=actor)
  union all select o.document,o.id,o.created_at from public.orders o where record_kind='orders' and (staff_scope or o.customer_id=actor)
  union all select t.document,t.id,t.created_at from public.test_order_runs t where record_kind='test_orders' and (staff_scope or t.customer_id=actor)
 ), classified as (
  select *,case when record_kind='quotes' then record->>'status' when record->'refund' is not null and record->'refund'<>'null'::jsonb then 'refunds' when record->>'stage' in ('delivered','cancelled') then 'closed' when record->>'stage' in ('awaiting_payment','awaiting_acceptance') then 'waiting' when record->>'stage' in ('awaiting_purchase','purchased','us_warehouse') then 'purchases' else 'shipments' end as lane,
   coalesce(record#>>'{refund,status}'='pending',false) or (record->>'stage' not in ('cancelled','delivered') and (
    (record->'issue' is not null and record->'issue'<>'null'::jsonb and record->>'issue'<>'') or
    exists(select 1 from jsonb_array_elements(coalesce(record->'cancellations','[]')) c where c->>'status'='pending') or
    exists(select 1 from jsonb_array_elements(coalesce(record#>'{operations,reviews}','[]')) r where r->>'resolved_at' is null))) as attention,
   record->>'stage'='delivered' or (record->>'stage'='cancelled' and coalesce(record#>>'{refund,status}','')<>'pending') as completed,
   lower(concat_ws(' ',id::text,record->>'product',record->>'variation',record->>'quote_id',record->>'tracking_number',record->>'carrier',case when staff_scope then record->>'email' end,case when staff_scope then record#>>'{operations,purchase,reference}' end,case when staff_scope then record#>>'{operations,warehouse,reference}' end)) as haystack
  from base
 ), filtered as (
  select * from classified where
   (state_filter='all' or (case when record_kind='quotes' then record->>'status' else record->>'stage' end)=state_filter or (state_filter='refund_pending' and record#>>'{refund,status}'='pending') or (state_filter='refund_simulated' and record#>>'{refund,status}'='simulated'))
   and (lane_filter='all' or lane=lane_filter) and (not attention_only or attention)
   and (history_filter='all' or (history_filter='completed')=completed)
   and not exists(select 1 from regexp_split_to_table(lower(btrim(search_text)),'\s+') term where term<>'' and strpos(haystack,term)=0)
 ), stats as (select count(*) as total,greatest(1,ceil(count(*)/25.0)::integer) as pages from filtered),
 bounds as (select least(page_number,pages) as n from stats),
 chosen as (select * from filtered order by created_at desc,id desc limit 25 offset (((select n from bounds)-1)*25))
 select jsonb_build_object('rows',coalesce((select jsonb_agg(record order by created_at desc,id desc) from chosen),'[]'),
 'page',(select n from bounds),'pages',(select pages from stats),'total',(select total from stats),
 'counts',coalesce((select jsonb_object_agg(lane,n) from (select lane,count(*) as n from classified group by lane) c),'{}')||jsonb_build_object('all',(select count(*) from classified),'attention',(select count(*) from classified where attention)),
 'related_quotes',coalesce((select jsonb_agg(to_jsonb(q)) from public.quotes q where record_kind<>'quotes' and (staff_scope or q.customer_id=actor) and q.id in(select (record->>'quote_id')::uuid from chosen)),'[]'),
 'related_orders',coalesce((select jsonb_agg(o.document) from public.orders o where record_kind='quotes' and (staff_scope or o.customer_id=actor) and o.quote_id in(select id from chosen)),'[]'))
 );
end;$$;
revoke all on function public.browse_records(text,uuid,boolean,integer,text,text,text,boolean,text) from public,anon,authenticated;
grant execute on function public.browse_records(text,uuid,boolean,integer,text,text,text,boolean,text) to service_role;
commit;
