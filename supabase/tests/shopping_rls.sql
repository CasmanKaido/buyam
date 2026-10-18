-- Rollback-only security checks for the server-owned shopping records.
begin;
insert into auth.users(id,email,email_confirmed_at) values
('f1000000-0000-4000-8000-000000000001','buyam-shopping-rls-a@example.invalid',now()),
('f1000000-0000-4000-8000-000000000002','buyam-shopping-rls-b@example.invalid',now());
insert into public.inbox_reads(customer_id,ids) values
('f1000000-0000-4000-8000-000000000001','["only-a"]'),
('f1000000-0000-4000-8000-000000000002','["only-b"]');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"f1000000-0000-4000-8000-000000000001","role":"authenticated"}',true);
do $$ declare target text; begin
 if (select count(*) from public.inbox_reads where customer_id in ('f1000000-0000-4000-8000-000000000001','f1000000-0000-4000-8000-000000000002'))<>1 then raise exception 'Inbox isolation failed';end if;
 foreach target in array array['orders','workflow_settings','rate_history','staff_activity'] loop
  begin execute format('select * from public.%I',target);raise exception 'Private table exposed: %',target;exception when insufficient_privilege then null;end;
 end loop;
 begin update public.inbox_reads set ids='[]';raise exception 'Customer read-marker writes bypass API';exception when insufficient_privilege then null;end;
 begin perform public.commit_workflow(0,'[]','[]',null,'[]','[]',null);raise exception 'Privileged transaction exposed';exception when insufficient_privilege then null;end;
end $$;
set local role anon;
do $$ declare target text; begin
 foreach target in array array['orders','workflow_settings','rate_history','staff_activity','inbox_reads'] loop
  begin execute format('select * from public.%I',target);raise exception 'Anonymous access: %',target;exception when insufficient_privilege then null;end;
 end loop;
 begin perform public.commit_workflow(0,'[]','[]',null,'[]','[]',null);raise exception 'Anonymous transaction exposed';exception when insufficient_privilege then null;end;
end $$;
reset role;
rollback;

-- Constraint and rollback checks execute as a trusted operator, without leaving
-- fixtures or overwriting application settings.
begin;
insert into auth.users(id,email,email_confirmed_at) values ('f1000000-0000-4000-8000-000000000003','buyam-shopping-integrity@example.invalid',now());
insert into public.quotes(id,customer_id,email,product,url,quantity,address,access_hash,status,total_minor,expires_at,revision,accepted_revision)
values('f1000000-0000-4000-8000-000000000013','f1000000-0000-4000-8000-000000000003','buyam-shopping-integrity@example.invalid','Integrity fixture','https://www.amazon.com/dp/test',1,'Test only',repeat('a',64),'accepted',10000,now()+interval '1 day',1,1);
insert into public.orders(id,quote_id,customer_id,created_at,version,document) values(
'f1000000-0000-4000-8000-000000000023','f1000000-0000-4000-8000-000000000013','f1000000-0000-4000-8000-000000000003',now(),0,
'{"id":"f1000000-0000-4000-8000-000000000023","quote_id":"f1000000-0000-4000-8000-000000000013","customer_id":"f1000000-0000-4000-8000-000000000003","version":0,"quote_revision":1,"total_minor":10000,"payment":"not_started","sample_paid":false,"stage":"awaiting_payment"}');
update public.quotes set order_id='f1000000-0000-4000-8000-000000000023' where id='f1000000-0000-4000-8000-000000000013';
do $$ declare doc jsonb; begin
 begin update public.orders set document=document-'payment' where id='f1000000-0000-4000-8000-000000000023';raise exception 'Missing payment allowed';exception when check_violation then null;end;
 begin update public.orders set document=document||'{"payment":"demo_verified"}' where id='f1000000-0000-4000-8000-000000000023';raise exception 'Demo payment allowed';exception when check_violation then null;end;
 begin update public.orders set document=document||'{"stage":"purchased"}' where id='f1000000-0000-4000-8000-000000000023';raise exception 'Unpaid purchase allowed';exception when check_violation then null;end;
 begin update public.orders set document=document-'customer_id' where id='f1000000-0000-4000-8000-000000000023';raise exception 'Missing identity allowed';exception when check_violation then null;end;
 select document||'{"version":1}' into doc from public.orders where id='f1000000-0000-4000-8000-000000000023';
 begin
  perform public.commit_workflow((select version from public.workflow_settings where id=true),'[]',jsonb_build_array(jsonb_build_object('expected',0,'record',doc)),null,
  '[{"id":"f1000000-0000-4000-8000-000000000033","actor_id":"f1000000-0000-4000-8000-000000000003","action":"Invalid staff fixture","entity":"order","entity_id":"f1000000-0000-4000-8000-000000000023","product":"Fixture","at":"2026-10-17T00:00:00Z"}]','[]',null);
  raise exception 'Unattributed staff mutation allowed';
 exception when raise_exception then if sqlerrm<>'Staff required' then raise;end if;end;
 if (select version from public.orders where id='f1000000-0000-4000-8000-000000000023')<>0 then raise exception 'Failed transaction partially committed';end if;
 begin perform public.commit_workflow(-1,'[]','[]',null,'[]','[]',null);raise exception 'Stale settings allowed';exception when sqlstate 'PT409' then null;end;
end $$;
rollback;
