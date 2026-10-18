begin;

-- Existing capability-only requests remain unowned. Never claim by matching email.
alter table public.quotes add column customer_id uuid references auth.users(id);
alter table public.quotes add column approved_by uuid references auth.users(id);
create index quotes_customer on public.quotes(customer_id, created_at desc);

-- Only trusted SQL/service-role operators may grant or revoke staff access.
create table public.staff_roles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('staff', 'owner')),
  created_at timestamptz not null default now()
);
alter table public.staff_roles enable row level security;
revoke all on public.staff_roles from anon, authenticated;
grant select on public.staff_roles to authenticated;
create policy own_role on public.staff_roles for select to authenticated using (user_id = (select auth.uid()));

-- Direct customer reads are limited to safe columns, even outside our API.
grant select (id, customer_id, product, quantity, variation, status, created_at,
  approved_at, expires_at, total_minor, breakdown, fx, tracking, note)
  on public.quotes to authenticated;
create policy own_quotes on public.quotes for select to authenticated
  using (customer_id = (select auth.uid()));

create table public.audit_events (
  id uuid primary key default gen_random_uuid(),
  quote_id uuid not null references public.quotes(id),
  actor_id uuid not null references auth.users(id),
  action text not null,
  created_at timestamptz not null default now()
);
alter table public.audit_events enable row level security;
revoke all on public.audit_events from anon, authenticated;

-- Trigger keeps approval attribution and audit insertion in the same transaction.
create function public.audit_quote_approval() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.status = 'requested' and new.status = 'approved' then
    if new.approved_by is null or not exists (
      select 1 from public.staff_roles where user_id = new.approved_by and role in ('staff', 'owner')
    ) then
      raise exception 'Approval requires an authorised staff actor';
    end if;
    insert into public.audit_events (quote_id, actor_id, action)
      values (new.id, new.approved_by, 'quote.approved');
  end if;
  return new;
end;
$$;
revoke all on function public.audit_quote_approval() from public, anon, authenticated;
create trigger quote_approval_audit before update on public.quotes
  for each row execute function public.audit_quote_approval();

commit;
