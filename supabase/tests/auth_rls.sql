-- Run after both migrations in the Supabase SQL editor (or psql).
-- Synthetic users/quotes are rolled back. A failed assertion aborts the transaction.
begin;
insert into auth.users (id, email, email_confirmed_at) values
 ('f0000000-0000-4000-8000-000000000001', 'buyam-rls-a@example.invalid', now()),
 ('f0000000-0000-4000-8000-000000000002', 'buyam-rls-b@example.invalid', now()),
 ('f0000000-0000-4000-8000-000000000003', 'buyam-rls-staff@example.invalid', now());
insert into public.staff_roles (user_id, role) values ('f0000000-0000-4000-8000-000000000003', 'staff');
insert into public.quotes (id, customer_id, email, product, url, quantity, address, access_hash) values
 ('f0000000-0000-4000-8000-000000000011', 'f0000000-0000-4000-8000-000000000001', 'buyam-rls-a@example.invalid', 'RLS test A', 'https://www.amazon.com/dp/test', 1, 'Test address', repeat('a',64)),
 ('f0000000-0000-4000-8000-000000000012', 'f0000000-0000-4000-8000-000000000002', 'buyam-rls-b@example.invalid', 'RLS test B', 'https://www.amazon.com/dp/test', 1, 'Test address', repeat('b',64));

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"f0000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
do $$
begin
 if (select count(id) from public.quotes where id in ('f0000000-0000-4000-8000-000000000011','f0000000-0000-4000-8000-000000000012')) <> 1 then raise exception 'Customer isolation failed'; end if;
 if exists (select 1 from public.staff_roles) then raise exception 'Role isolation failed'; end if;
 begin perform access_hash from public.quotes; raise exception 'Token hashes exposed'; exception when insufficient_privilege then null; end;
 begin update public.quotes set status = 'cancelled'; raise exception 'Customer mutation allowed'; exception when insufficient_privilege then null; end;
 begin insert into public.staff_roles values ('f0000000-0000-4000-8000-000000000001','owner', now()); raise exception 'Self promotion allowed'; exception when insufficient_privilege then null; end;
 begin perform id from public.email_outbox; raise exception 'Outbox exposed'; exception when insufficient_privilege then null; end;
 begin perform id from public.audit_events; raise exception 'Audit exposed'; exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claims', '{"sub":"f0000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
do $$
begin
 if exists (select id from public.quotes where id = 'f0000000-0000-4000-8000-000000000011') then raise exception 'Second customer can read first customer'; end if;
end $$;
set local role anon;
do $$
begin
 begin perform id from public.quotes; raise exception 'Anonymous read allowed'; exception when insufficient_privilege then null; end;
end $$;
reset role;

update public.quotes set status = 'approved', approved_by = 'f0000000-0000-4000-8000-000000000003', total_minor = 10000, expires_at = now() + interval '24 hours'
 where id = 'f0000000-0000-4000-8000-000000000011';
do $$
begin
 if (select count(*) from public.audit_events where quote_id = 'f0000000-0000-4000-8000-000000000011' and actor_id = 'f0000000-0000-4000-8000-000000000003' and action = 'quote.approved') <> 1 then raise exception 'Approval audit missing'; end if;
 begin
   update public.quotes set status = 'approved', approved_by = 'f0000000-0000-4000-8000-000000000001', total_minor = 10000, expires_at = now() + interval '24 hours' where id = 'f0000000-0000-4000-8000-000000000012';
   raise exception 'Non-staff approval allowed';
 exception when raise_exception then
   if sqlerrm <> 'Approval requires an authorised staff actor' then raise; end if;
 end;
end $$;
rollback;
