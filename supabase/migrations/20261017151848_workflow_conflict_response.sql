begin;
-- A stale business version needs client review, not a database transaction retry.
-- PT409 returns HTTP 409 without PostgREST retrying intentional 40001 errors.
create or replace function public.commit_workflow(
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
    raise exception using errcode='PT409', message='Workflow settings changed';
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
        raise exception using errcode='PT409',message='Quotation changed';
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
      if not found or old_order.version<>(change->>'expected')::integer then raise exception using errcode='PT409',message='Order changed'; end if;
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
      if found then raise exception using errcode='PT409',message='Inbox changed'; end if;
      insert into public.inbox_reads(customer_id,ids) values((rec->>'customer_id')::uuid,rec->'ids');
    else
      if not found or read_version<>(rec->>'expected')::integer then raise exception using errcode='PT409',message='Inbox changed'; end if;
      update public.inbox_reads set ids=rec->'ids',version=version+1 where customer_id=(rec->>'customer_id')::uuid;
    end if;
  end loop;
end;
$$;
revoke all on function public.commit_workflow(integer,jsonb,jsonb,jsonb,jsonb,jsonb,uuid) from public,anon,authenticated;
grant execute on function public.commit_workflow(integer,jsonb,jsonb,jsonb,jsonb,jsonb,uuid) to service_role;
commit;
