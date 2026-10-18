begin;
create table public.product_packages(
 key text primary key check(key ~ '^[a-f0-9]{64}$'),product_url text not null,variation text not null check(length(variation) between 1 and 500),
 weight_kg numeric not null check(weight_kg>0 and weight_kg<=1000),length_cm numeric check(length_cm>0 and length_cm<=1000),width_cm numeric check(width_cm>0 and width_cm<=1000),height_cm numeric check(height_cm>0 and height_cm<=1000),
 version integer not null check(version>0),active boolean not null default true,verified_at timestamptz not null,expires_at timestamptz not null,
 note text not null check(length(note) between 10 and 500),verified_by uuid not null references auth.users(id),
 source_quote uuid not null references public.quotes(id),source_revision integer not null,source_line integer not null check(source_line between 0 and 9),
 check(expires_at>verified_at and expires_at<=verified_at+interval '90 days'),
 check((length_cm is null and width_cm is null and height_cm is null) or (length_cm is not null and width_cm is not null and height_cm is not null))
);
create index product_packages_source on public.product_packages(source_quote);
create index product_packages_verifier on public.product_packages(verified_by);
create table public.product_package_events(
 id uuid primary key default gen_random_uuid(),package_key text not null references public.product_packages(key) on delete cascade,
 version integer not null,actor uuid not null references auth.users(id),action text not null check(action in ('save','deactivate')),
 at timestamptz not null default now(),snapshot jsonb not null,unique(package_key,version)
);
create index product_package_events_actor on public.product_package_events(actor);
alter table public.product_packages enable row level security;
alter table public.product_package_events enable row level security;
revoke all on public.product_packages,public.product_package_events from anon,authenticated;
grant select,insert,update,delete on public.product_packages,public.product_package_events to service_role;
create function public.write_product_package(actor uuid,action text,target_quote uuid,line_index integer,expected_quote_version integer,expected_package_version integer,identity jsonb,note text) returns public.product_packages
language plpgsql security invoker set search_path='' as $$
declare q public.quotes;old public.product_packages;saved public.product_packages;line jsonb;item jsonb;moment timestamptz:=clock_timestamp();begin
 if actor is null or not exists(select 1 from public.staff_roles r where r.user_id=actor and r.role in ('staff','owner')) then raise exception 'Staff required';end if;
 if action is null or action not in ('save','deactivate') or line_index is null or line_index not between 0 and 9 or (identity->>'key') !~ '^[a-f0-9]{64}$' then raise exception 'Invalid package action';end if;
 perform pg_catalog.pg_advisory_xact_lock(481238,pg_catalog.hashtext(identity->>'key'));
 select * into q from public.quotes where id=target_quote for share;
 if not found or q.state_version is distinct from expected_quote_version then raise exception using errcode='PT409',message='Quotation changed';end if;
 item:=q.items->line_index;
 if item is null or identity->>'variation' is distinct from trim(regexp_replace(item->>'variation','\s+',' ','g')) then raise exception 'Invalid package identity';end if;
 select * into old from public.product_packages where key=identity->>'key' for update;
 if (case when found then old.version else null end) is distinct from expected_package_version then raise exception using errcode='PT409',message='Package changed';end if;
 if action='deactivate' then
  if old.key is null then raise exception 'Saved package not found';end if;
  update public.product_packages set active=false,version=version+1 where key=old.key returning * into saved;
 else
  if q.status not in ('approved','accepted') or q.shipping is null or q.revision<1 or note is null or length(note) not between 10 and 500 then raise exception 'Verified approved package required';end if;
  line:=q.shipping->'lines'->line_index;
  if line is null or (line->>'quantity')::integer is distinct from (item->>'quantity')::integer then raise exception 'Invalid source package';end if;
  insert into public.product_packages(key,product_url,variation,weight_kg,length_cm,width_cm,height_cm,version,active,verified_at,expires_at,note,verified_by,source_quote,source_revision,source_line)
  values(identity->>'key',identity->>'product_url',identity->>'variation',(line->>'weight_kg')::numeric,(line->>'length_cm')::numeric,(line->>'width_cm')::numeric,(line->>'height_cm')::numeric,coalesce(old.version,0)+1,true,moment,moment+interval '90 days',note,actor,q.id,q.revision,line_index)
  on conflict(key) do update set product_url=excluded.product_url,variation=excluded.variation,weight_kg=excluded.weight_kg,length_cm=excluded.length_cm,width_cm=excluded.width_cm,height_cm=excluded.height_cm,version=excluded.version,active=true,verified_at=excluded.verified_at,expires_at=excluded.expires_at,note=excluded.note,verified_by=excluded.verified_by,source_quote=excluded.source_quote,source_revision=excluded.source_revision,source_line=excluded.source_line
  returning * into saved;
 end if;
 insert into public.product_package_events(package_key,version,actor,action,snapshot) values(saved.key,saved.version,actor,action,to_jsonb(saved));
 return saved;
end;$$;
revoke all on function public.write_product_package(uuid,text,uuid,integer,integer,integer,jsonb,text) from public,anon,authenticated;
grant execute on function public.write_product_package(uuid,text,uuid,integer,integer,integer,jsonb,text) to service_role;
commit;
