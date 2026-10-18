begin;
insert into auth.users(id,email,email_confirmed_at) values('f5000000-0000-4000-8000-000000000001','delivery-qa@example.invalid',now());
insert into public.quotes(id,customer_id,email,product,url,quantity,address,access_hash,status)
values('f5000000-0000-4000-8000-000000000011','f5000000-0000-4000-8000-000000000001','delivery-qa@example.invalid','Delivery SQL fixture','https://www.amazon.com/dp/BUYAMTEST',1,'Legacy saved address',repeat('a',64),'requested');
do $$ declare good jsonb:='{"recipient_name":"Test Recipient","phone":"+2348012345678","state":"Lagos","city":"Ikeja","address_line":"14 Synthetic Example Street","country":"NG"}';bad jsonb;begin
 if (select delivery is not null from public.quotes where id='f5000000-0000-4000-8000-000000000011') then raise exception 'Legacy contact invented';end if;
 update public.quotes set delivery=good where id='f5000000-0000-4000-8000-000000000011';
 foreach bad in array array['{}'::jsonb,'null'::jsonb,good||'{"phone":"08012345678"}',good||'{"country":"US"}',good||'{"state":"Unknown"}',good||'{"recipient_name":1}',good||'{"token":"PRIVATE"}',good-'city'] loop
  begin update public.quotes set delivery=bad where id='f5000000-0000-4000-8000-000000000011';raise exception 'Invalid delivery persisted';exception when check_violation then null;end;
 end loop;
 if (select delivery from public.quotes where id='f5000000-0000-4000-8000-000000000011') is distinct from good then raise exception 'Contact changed during rejection';end if;
end $$;
set local role authenticated;
do $$ begin begin perform delivery from public.quotes;raise exception 'Browser read private delivery column';exception when insufficient_privilege then null;end;end $$;
set local role anon;
do $$ begin begin perform delivery from public.quotes;raise exception 'Anonymous read private delivery column';exception when insufficient_privilege then null;end;end $$;
reset role;
rollback;
