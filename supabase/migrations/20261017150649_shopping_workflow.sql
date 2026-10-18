begin;

alter table public.quotes drop constraint quotes_status_check;
alter table public.quotes add constraint quotes_status_check check (status in ('requested','needs_information','rejected','approved','accepted','paid','purchased','us_warehouse','shipped','arrived','delivered','cancelled'));
alter table public.quotes
  add column items jsonb,
  add column shipping jsonb,
  add column revision integer not null default 0 check (revision >= 0),
  add column state_version integer not null default 0 check (state_version >= 0),
  add column revisions jsonb not null default '[]' check (jsonb_typeof(revisions) = 'array'),
  add column conversation jsonb not null default '[]' check (jsonb_typeof(conversation) = 'array'),
  add column accepted_revision integer,
  add column accepted_at timestamptz,
  add column change_reason text,
  add column rejection jsonb,
  add column order_id uuid,
  add column review_started_at timestamptz,
  add column review_wait_seconds integer check (review_wait_seconds between 60 and 7200),
  add constraint quote_items_array check (items is null or (jsonb_typeof(items) = 'array' and jsonb_array_length(items) between 1 and 10));

-- Preserve issued prices and existing ownership; never import local demo data.
update public.quotes set revision=1, revisions=jsonb_build_array(jsonb_build_object(
  'revision',1,'breakdown',breakdown,'fx',fx,'total_minor',total_minor,
  'approved_at',approved_at,'expires_at',expires_at,'reason','Original quotation',
  'accepted_at',case when status='accepted' then approved_at else null end,'superseded_at',null)),
  accepted_revision=case when status='accepted' then 1 else null end,
  accepted_at=case when status='accepted' then approved_at else null end
where breakdown is not null and fx is not null and total_minor is not null and approved_at is not null and expires_at is not null;

create table public.workflow_settings (
  id boolean primary key default true check (id),
  version integer not null default 0,
  shipping jsonb,
  review jsonb
);
insert into public.workflow_settings(id) values(true);
create table public.rate_history (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid not null references auth.users(id),
  version integer not null unique,
  shipping jsonb, review jsonb, at timestamptz not null default now()
);
create table public.orders (
  id uuid primary key,
  quote_id uuid not null unique references public.quotes(id),
  customer_id uuid not null references auth.users(id),
  created_at timestamptz not null,
  version integer not null check (version >= 0),
  document jsonb not null,
  constraint live_orders_unpaid check (
    document->>'payment' = 'not_started' and document->>'sample_paid' = 'false'
    and document->>'stage' in ('awaiting_payment','awaiting_acceptance','cancelled')
    and coalesce(jsonb_array_length(document->'payment_attempts'),0)=0
    and document->'refund' is null
  ),
  constraint order_identity check (
    (document->>'id')::uuid=id and (document->>'quote_id')::uuid=quote_id
    and (document->>'customer_id')::uuid=customer_id and (document->>'version')::integer=version
  )
);
-- Intentionally no payment-writing path until a verified provider is integrated.
-- The document keeps the immutable cart/price/package snapshot and operational
-- history together; indexed identity/version columns support scoped transactions.
alter table public.quotes add constraint quote_order_fk foreign key(order_id) references public.orders(id) deferrable initially deferred;
create index orders_customer on public.orders(customer_id, created_at desc);
create table public.staff_activity (
  id uuid primary key, actor_id uuid not null references auth.users(id),
  action text not null, entity text not null check (entity in ('quote','order')),
  entity_id uuid not null, product text not null, at timestamptz not null
);
create index staff_activity_time on public.staff_activity(at desc);
create table public.inbox_reads (
  customer_id uuid primary key references auth.users(id) on delete cascade,
  version integer not null default 0,
  ids jsonb not null default '[]' check (jsonb_typeof(ids)='array')
);
alter table public.workflow_settings enable row level security;
alter table public.rate_history enable row level security;
alter table public.orders enable row level security;
alter table public.staff_activity enable row level security;
alter table public.inbox_reads enable row level security;
revoke all on public.workflow_settings,public.rate_history,public.orders,public.staff_activity,public.inbox_reads from anon,authenticated;
grant all on public.workflow_settings,public.rate_history,public.orders,public.staff_activity,public.inbox_reads to service_role;
-- Orders contain private operations records. Customer-safe projections are made
-- by authenticated server endpoints, never through a broadly granted JSON column.
grant select on public.inbox_reads to authenticated;
create policy own_inbox_reads on public.inbox_reads for select to authenticated using (customer_id=(select auth.uid()));
grant select (items,shipping,revision,state_version,revisions,conversation,accepted_revision,accepted_at,change_reason,rejection,order_id,review_started_at,review_wait_seconds) on public.quotes to authenticated;

-- One database transaction commits related quote/order/history changes. Every
-- changed entity compares its loaded version under a lock. Never retry a stale
-- business operation automatically: the customer/staff must review fresh data.
create function public.commit_workflow(
  expected_settings integer, quote_changes jsonb, order_changes jsonb,
  settings_change jsonb, activities jsonb, read_changes jsonb, actor_id uuid
) returns void language plpgsql security invoker set search_path='' as $$
declare
  current_settings public.workflow_settings;
  change jsonb; rec jsonb; q public.quotes; previous public.quotes;
  old_order public.orders; next_order public.orders;
  read_version integer;
begin
  select * into strict current_settings from public.workflow_settings where id=true for update;
  if current_settings.version <> expected_settings then
    raise exception using errcode='40001', message='Workflow settings changed';
  end if;
  if jsonb_array_length(quote_changes)>1 or jsonb_array_length(order_changes)>1 then
    raise exception 'Only one quotation and its order may change per operation';
  end if;
  for change in select value from jsonb_array_elements(quote_changes) loop
    rec:=change->'record';
    q:=jsonb_populate_record(null::public.quotes,rec);
    if change->>'expected' is null then
      if q.state_version<>0 or q.status<>'requested' or q.customer_id is null or q.order_id is not null then raise exception 'Invalid new request'; end if;
      insert into public.quotes select q.*;
    else
      select * into previous from public.quotes where id=q.id for update;
      if not found or previous.state_version<>(change->>'expected')::integer then
        raise exception using errcode='40001',message='Quotation changed';
      end if;
      if q.state_version<>previous.state_version+1 or q.customer_id is distinct from previous.customer_id then raise exception 'Invalid quotation version'; end if;
      if q.status='accepted' and (previous.status<>'approved' or previous.expires_at<=clock_timestamp() or q.accepted_revision<>previous.revision) then raise exception 'Quotation unavailable'; end if;
      update public.quotes set status=q.status,shipping=q.shipping,revision=q.revision,state_version=q.state_version,
        revisions=q.revisions,conversation=q.conversation,accepted_revision=q.accepted_revision,accepted_at=q.accepted_at,
        change_reason=q.change_reason,rejection=q.rejection,order_id=q.order_id,review_started_at=q.review_started_at,
        review_wait_seconds=q.review_wait_seconds,breakdown=q.breakdown,fx=q.fx,total_minor=q.total_minor,
        approved_at=q.approved_at,approved_by=q.approved_by,expires_at=q.expires_at,continuation_hash=q.continuation_hash
      where id=q.id;
    end if;
  end loop;
  for change in select value from jsonb_array_elements(order_changes) loop
    rec:=change->'record';
    select * into q from public.quotes where id=(rec->>'quote_id')::uuid;
    if not found or q.customer_id is distinct from (rec->>'customer_id')::uuid or q.order_id is distinct from (rec->>'id')::uuid then raise exception 'Invalid order ownership'; end if;
    if rec->>'stage'<>'awaiting_acceptance' and rec->>'stage'<>'cancelled' and
      (q.status<>'accepted' or q.accepted_revision<>(rec->>'quote_revision')::integer or q.total_minor<>(rec->>'total_minor')::bigint) then raise exception 'Order does not match accepted quotation'; end if;
    if change->>'expected' is null then
      if (rec->>'version')::integer<>0 or q.status<>'accepted' then raise exception 'Invalid new order'; end if;
      insert into public.orders(id,quote_id,customer_id,created_at,version,document)
        values ((rec->>'id')::uuid,q.id,q.customer_id,(rec->>'created_at')::timestamptz,0,rec);
    else
      select * into old_order from public.orders where id=(rec->>'id')::uuid for update;
      if not found or old_order.version<>(change->>'expected')::integer then raise exception using errcode='40001',message='Order changed'; end if;
      if (rec->>'version')::integer<>old_order.version+1 or old_order.quote_id<>q.id then raise exception 'Invalid order version'; end if;
      update public.orders set version=(rec->>'version')::integer,document=rec where id=old_order.id;
    end if;
  end loop;
  if settings_change is not null then
    if not exists(select 1 from public.staff_roles r where r.user_id=actor_id and r.role='owner') then raise exception 'Owner required'; end if;
    update public.workflow_settings set version=version+1,shipping=settings_change->'shipping',review=settings_change->'review' where id=true;
    insert into public.rate_history(actor_id,version,shipping,review) values(actor_id,current_settings.version+1,settings_change->'shipping',settings_change->'review');
  end if;
  for rec in select value from jsonb_array_elements(activities) loop
    if not exists(select 1 from public.staff_roles r where r.user_id=(rec->>'actor_id')::uuid and r.role in ('staff','owner')) then raise exception 'Staff required'; end if;
    insert into public.staff_activity select (jsonb_populate_record(null::public.staff_activity,rec)).*;
  end loop;
  for rec in select value from jsonb_array_elements(read_changes) loop
    select version into read_version from public.inbox_reads where customer_id=(rec->>'customer_id')::uuid for update;
    if rec->>'expected' is null then
      if found then raise exception using errcode='40001',message='Inbox changed'; end if;
      insert into public.inbox_reads(customer_id,ids) values((rec->>'customer_id')::uuid,rec->'ids');
    else
      if not found or read_version<>(rec->>'expected')::integer then raise exception using errcode='40001',message='Inbox changed'; end if;
      update public.inbox_reads set ids=rec->'ids',version=version+1 where customer_id=(rec->>'customer_id')::uuid;
    end if;
  end loop;
end;
$$;
revoke all on function public.commit_workflow(integer,jsonb,jsonb,jsonb,jsonb,jsonb,uuid) from public,anon,authenticated;
grant execute on function public.commit_workflow(integer,jsonb,jsonb,jsonb,jsonb,jsonb,uuid) to service_role;
commit;
