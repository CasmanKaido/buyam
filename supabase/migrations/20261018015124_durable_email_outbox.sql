begin;
alter table public.email_outbox
 add column event_key text unique,
 add column quote_revision integer,
 add column status text not null default 'pending' check(status in ('pending','sending','sent','failed','obsolete')),
 add column attempts integer not null default 0 check(attempts between 0 and 6),
 add column next_attempt_at timestamptz not null default now(),
 add column first_attempt_at timestamptz,
 add column lease_token uuid,
 add column lease_until timestamptz,
 add column sender text,
 add column last_result text;
-- Existing rows may already have reached the provider. Never replay them blindly.
update public.email_outbox set status=case when sent_at is null then 'failed' else 'sent' end,
 last_result=case when sent_at is null then 'legacy_review_required' else 'accepted' end;
create index email_outbox_due on public.email_outbox(next_attempt_at,created_at) where status in ('pending','sending');
revoke all on public.email_outbox from anon,authenticated;
grant select,insert,update,delete on public.email_outbox to service_role;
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
      -- Re-check a capability at commit time; expiry/revocation cannot race acceptance.
      if change->>'link_hash' is not null and (
        previous.links_revoked_at is not null or (
          (previous.access_hash=change->>'link_hash' and previous.access_expires_at>clock_timestamp()) or
          (previous.continuation_hash=change->>'link_hash' and previous.expires_at>clock_timestamp())
        ) is not true
      ) then raise exception 'Quotation link unavailable';end if;
      update public.quotes set status=q.status,shipping=q.shipping,revision=q.revision,state_version=q.state_version,
        revisions=q.revisions,conversation=q.conversation,accepted_revision=q.accepted_revision,accepted_at=q.accepted_at,
        change_reason=q.change_reason,rejection=q.rejection,order_id=q.order_id,review_started_at=q.review_started_at,
        review_wait_seconds=q.review_wait_seconds,breakdown=q.breakdown,fx=q.fx,total_minor=q.total_minor,
        approved_at=q.approved_at,approved_by=q.approved_by,expires_at=q.expires_at,continuation_hash=q.continuation_hash
      where id=q.id;
    end if;
    if change->'notification' is not null then
      if q.status<>'approved' or q.revision is null or
         not exists(select 1 from public.staff_roles where user_id=q.approved_by and role in ('staff','owner')) or
         (change->>'expected' is not null and q.revision<=previous.revision) then
        raise exception 'Invalid notification event';
      end if;
      if length(change->'notification'->>'subject') not between 1 and 200 or
         length(change->'notification'->>'body') not between 1 and 4000 then raise exception 'Invalid notification';end if;
      insert into public.email_outbox(quote_id,recipient,subject,body,event_key,quote_revision)
       values(q.id,q.email,change->'notification'->>'subject',change->'notification'->>'body',
        'quote.ready/'||q.id::text||'/'||q.revision::text,q.revision);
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

-- Claim one at a time so the HTTP timeout is comfortably below the lease.
-- SKIP LOCKED prevents concurrent workers claiming the same notification.
create function public.claim_email_jobs(mail_sender text) returns setof public.email_outbox
language plpgsql security invoker set search_path='' as $$
declare job public.email_outbox; q public.quotes;
begin
 if mail_sender is null or length(mail_sender) not between 3 and 320 then raise exception 'Sender required';end if;
 for job in select * from public.email_outbox
   where status in ('pending','sending') and next_attempt_at<=clock_timestamp()
     and (lease_until is null or lease_until<=clock_timestamp())
   order by next_attempt_at,created_at limit 25 for update skip locked
 loop
   select * into q from public.quotes where id=job.quote_id;
   if not found or q.status<>'approved' or q.revision is distinct from job.quote_revision
      or q.expires_at<=clock_timestamp() or q.links_revoked_at is not null then
     update public.email_outbox set status='obsolete',last_result='quote_unavailable',lease_token=null,lease_until=null where id=job.id;
   elsif job.attempts>=6 or job.first_attempt_at<=clock_timestamp()-interval '23 hours' then
     update public.email_outbox set status='failed',last_result='retry_limit',lease_token=null,lease_until=null where id=job.id;
   else
     update public.email_outbox set status='sending',attempts=attempts+1,
       first_attempt_at=coalesce(first_attempt_at,clock_timestamp()),sender=coalesce(sender,mail_sender),
       lease_token=gen_random_uuid(),lease_until=clock_timestamp()+interval '2 minutes'
       where id=job.id returning * into job;
     return next job;return;
   end if;
 end loop;
end;$$;
create function public.settle_email_job(job_id uuid,claim_token uuid,outcome text,result_code text) returns boolean
language plpgsql security invoker set search_path='' as $$
declare job public.email_outbox;
begin
 if outcome is null or outcome not in ('sent','retry','failed') or result_code is null or result_code !~ '^[a-z0-9_]{1,40}$' then raise exception 'Invalid delivery outcome';end if;
 select * into job from public.email_outbox where id=job_id for update;
 if not found or job.status<>'sending' or job.lease_token is distinct from claim_token or job.lease_until<=clock_timestamp() then return false;end if;
 update public.email_outbox set
   status=case when outcome='sent' then 'sent' when outcome='failed' or attempts>=6 then 'failed' else 'pending' end,
   sent_at=case when outcome='sent' then clock_timestamp() else null end,last_result=result_code,
   next_attempt_at=clock_timestamp()+make_interval(secs=>least(3600,60*(2^job.attempts)::integer)),
   lease_token=null,lease_until=null where id=job.id;
 return true;
end;$$;
revoke all on function public.claim_email_jobs(text),public.settle_email_job(uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.claim_email_jobs(text),public.settle_email_job(uuid,uuid,text,text) to service_role;
commit;
