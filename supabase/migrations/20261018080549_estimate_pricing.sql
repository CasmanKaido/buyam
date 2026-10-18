begin;
create table public.estimate_pricing(
 id boolean primary key default true check(id),version integer not null check(version>0),document jsonb not null,
 updated_by uuid not null references auth.users(id),updated_at timestamptz not null default now(),
 check(document ?& array['version','enabled','fx','fx_valid_until','us_delivery_usd','customs_usd','local_delivery_usd','service_mode','service_value','estimate_minutes','updated_at']),
 check(coalesce(jsonb_typeof(document->'enabled')='boolean' and (document->>'version')::integer=version and
 (document->>'fx')::numeric between 0.01 and 1000000 and (document->>'us_delivery_usd')::numeric between 0 and 100000 and
 (document->>'customs_usd')::numeric between 0 and 100000 and (document->>'local_delivery_usd')::numeric between 0 and 100000 and
 document->>'service_mode' in ('fixed','percentage') and (document->>'service_value')::numeric between 0 and case when document->>'service_mode'='percentage' then 100 else 100000 end and
 (document->>'estimate_minutes')::numeric between 1 and 15 and (document->>'estimate_minutes')::numeric=trunc((document->>'estimate_minutes')::numeric) and
 (document->>'fx_valid_until')::timestamptz is not null,false))
);
create index estimate_pricing_owner on public.estimate_pricing(updated_by);
create table public.estimate_pricing_history(version integer primary key,actor uuid not null references auth.users(id),at timestamptz not null default now(),document jsonb not null);
create index estimate_pricing_history_actor on public.estimate_pricing_history(actor);
alter table public.estimate_pricing enable row level security;
alter table public.estimate_pricing_history enable row level security;
revoke all on public.estimate_pricing,public.estimate_pricing_history from anon,authenticated;
grant select,insert,update,delete on public.estimate_pricing,public.estimate_pricing_history to service_role;
create function public.save_estimate_pricing(actor uuid,expected_version integer,rules jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare current_version integer;begin
 if actor is null or not exists(select 1 from public.staff_roles r where r.user_id=actor and r.role='owner') then raise exception 'Owner required';end if;
 perform pg_catalog.pg_advisory_xact_lock(481239,1);
 select version into current_version from public.estimate_pricing where id=true for update;
 if expected_version is null or coalesce(current_version,0)<>expected_version then raise exception using errcode='PT409',message='Pricing changed';end if;
 if (rules->>'version')::integer is distinct from expected_version+1 or ((rules->>'enabled')::boolean and (rules->>'fx_valid_until')::timestamptz<=clock_timestamp()) then raise exception 'Invalid pricing rules';end if;
 insert into public.estimate_pricing(id,version,document,updated_by) values(true,expected_version+1,rules,actor)
 on conflict(id) do update set version=excluded.version,document=excluded.document,updated_by=excluded.updated_by,updated_at=clock_timestamp();
 insert into public.estimate_pricing_history(version,actor,document) values(expected_version+1,actor,rules);
 return rules;
end;$$;
revoke all on function public.save_estimate_pricing(uuid,integer,jsonb) from public,anon,authenticated;
grant execute on function public.save_estimate_pricing(uuid,integer,jsonb) to service_role;
commit;
